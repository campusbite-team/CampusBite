import json
import os
from pathlib import Path
import re
import struct
import subprocess
import sys
import time
from urllib.request import Request, urlopen
from xml.etree import ElementTree


APP = 'vn.campusbite.app'
ORIGIN = 'http://127.0.0.1:17684'
UI_PATH = '/sdcard/pr61-qa-window.xml'
PROOF = Path(os.environ['PR61_PROOF'])


def adb(*args):
    result = subprocess.run(['adb', *args], capture_output=True, timeout=30, check=False)
    if result.returncode:
        raise RuntimeError(f'adb command failed: {args[0]} {args[1]}')
    return result.stdout


def shell(*args):
    return adb('shell', *args).decode(errors='replace')


def control(path, method='GET'):
    with urlopen(Request(ORIGIN + path, method=method), timeout=12) as response:
        return json.load(response)


def wait(probe, label, seconds=35, interval=0.25):
    before = time.monotonic() + seconds
    while time.monotonic() < before:
        value = probe()
        if value is not None and value is not False:
            return value
        time.sleep(interval)
    raise AssertionError(f'Did not observe {label}')


def snapshot():
    result = shell('uiautomator', 'dump', UI_PATH)
    if 'dumped' not in result.lower():
        return []
    return list(ElementTree.fromstring(adb('exec-out', 'cat', UI_PATH)).iter('node'))


def matches(node, label, contains=False):
    values = (node.get('text') or '', node.get('content-desc') or '')
    return any(label in value for value in values) if contains else label in values


def find(label, *, enabled=False, contains=False, screen=None):
    nodes = [node for node in (snapshot() if screen is None else screen)
             if matches(node, label, contains)
             and (not enabled or node.get('enabled') == 'true')]
    return max(nodes, key=lambda node: node.get('clickable') == 'true', default=None)


def swiped_find(label, *, enabled=False):
    for _ in range(8):
        screen = snapshot()
        result = find(label, enabled=enabled, screen=screen)
        if result is not None:
            return result
        scroll_page(screen)
    return None


def bounds(node):
    return tuple(int(n) for n in re.findall(r'\d+', node.get('bounds')))


def tap(node):
    left, top, right, bottom = bounds(node)
    assert right > left and bottom > top
    shell('input', 'tap', str((left + right) // 2), str((top + bottom) // 2))


def scroll_page(screen, *, up=False):
    areas = [bounds(node) for node in screen if node.get('scrollable') == 'true']
    vertical = [area for area in areas if area[3] - area[1] > 260]
    if vertical:
        left, top, right, bottom = max(vertical, key=lambda area: area[3] - area[1])
    else:
        png = adb('exec-out', 'screencap', '-p')
        width, height = struct.unpack('>II', png[16:24])
        left, top, right, bottom = 0, 0, width, height
    x = str((left + right) // 2)
    top_point = str(top + (bottom - top) * 27 // 100)
    bottom_point = str(top + (bottom - top) * 79 // 100)
    start, end = (top_point, bottom_point) if up else (bottom_point, top_point)
    shell('input', 'swipe', x, start, x, end, '400')


def click(label, *, scroll=False, contains=False):
    assert not (scroll and contains)
    lookup = swiped_find if scroll else find
    node = wait(lambda: lookup(label, enabled=True) if scroll else
                lookup(label, enabled=True, contains=contains), label)
    tap(node)


def enter(text):
    assert re.fullmatch(r'[A-Za-z0-9@._ -]+', text)
    shell('input', 'text', text.replace(' ', '%s'))


def screenshot(name):
    image = adb('exec-out', 'screencap', '-p')
    assert image.startswith(b'\x89PNG\r\n\x1a\n')
    (PROOF / name).write_bytes(image)


def sign_in(role, password):
    shell('pm', 'clear', APP)
    shell('am', 'start', '-W', '-n', f'{APP}/.MainActivity')
    click('Email')
    enter(f'{role}1@example.invalid')
    click('Mật khẩu')
    enter(password)
    shell('input', 'keyevent', '4')
    click('Đăng nhập')
    wait(lambda: find('Đơn hàng'), f'{role} signed in')


def wait_text(label, *, seconds=35):
    return wait(lambda: find(label), label, seconds)


def focused_reason(label):
    node = find(label)
    return (node is not None and node.get('class') == 'android.widget.EditText'
            and node.get('focused') == 'true' and node.get('enabled') == 'true')


def keyboard_visible():
    state = shell('dumpsys', 'input_method')
    if re.search(r'\bm(InputShown|IsInputViewShown)=true\b', state):
        return True
    insets = shell('dumpsys', 'window', 'insets')
    return bool(re.search(r'\btype=ime\b[^\n]*\bvisible=true\b', insets, re.IGNORECASE))


def payment(action):
    return next((record for record in control('/qa/state')['payments']
                 if record['action'] == action and record['status'] == 200), None)


def student_qr(order_code, password):
    sign_in('student', password)
    click('Đơn hàng')
    click(order_code, contains=True)
    print('Opened the seeded order from the Android student order list.')
    click('Xem mã QR', scroll=True)
    wait_text('Mã QR thử nghiệm')
    click('Sao chép nội dung', scroll=True)
    wait_text('Đã sao chép nội dung.')
    version = control('/qa/advance', 'POST')['version']
    wait(lambda: control('/qa/state')['studentDetail'].get('version') == version,
         f'Android student received DELIVERING version {version}')
    time.sleep(0.8)
    click('Đã chuyển', scroll=True)
    report = wait(lambda: payment('report'), 'payment report accepted')
    assert report['version'] == f'"{version}"', report
    wait(lambda: swiped_find('Đang kiểm tra thanh toán'), 'student shows REPORTED')
    screenshot('student-reported-android.png')
    print(f'PASS Android 15: QR and Clipboard opened, dialog stayed open at DELIVERING, report used If-Match v{version}.')


def shop_reject_and_confirm(order_code, password):
    sign_in('shop', password)
    click('Đơn hàng')
    click('Tất cả')
    click(f'Đơn {order_code}')
    print('Opened the same order from the Android shop order list.')
    click('Mở đối soát QR', scroll=True)
    click('Từ chối đối soát', scroll=True)
    reason = 'Lý do từ chối đối soát'
    click(reason, scroll=True)
    enter('Chua thay')
    wait(lambda: focused_reason(reason), 'focused rejection reason')
    wait(keyboard_visible, 'native keyboard visible')
    control('/qa/hold-shop-poll', 'POST')
    wait(lambda: control('/qa/state')['poll'] == 'fetching', 'background GET in flight', 25)
    assert focused_reason(reason), 'Shop rejection input lost focus or became disabled during polling'
    assert keyboard_visible(), 'Android keyboard closed during polling'
    assert control('/qa/state')['poll'] == 'fetching', 'The simulated GET finished before input was checked'
    enter(' giao dich')
    screenshot('shop-reason-android.png')
    wait(lambda: control('/qa/state')['poll'] == 'finished', 'background GET completed')
    field = find(reason)
    assert field is not None and field.get('text') == 'Chua thay giao dich', 'The input lost part of its text'
    shell('input', 'keyevent', '4')
    click('Xác nhận từ chối đối soát', scroll=True)
    wait(lambda: payment('reject'), 'rejection saved in API')
    print('PASS Android 15: rejection input kept focus, keyboard stayed visible and new text saved through a background GET.')

    control('/qa/arrive-and-report', 'POST')
    wait(lambda: swiped_find('Chờ xác nhận thanh toán QR trước khi hoàn tất đơn.'),
         'ARRIVED QR blocked for completion')
    assert find('Hoàn tất đơn') is None, 'Completion was visible for an unpaid QR'
    scroll_page(snapshot(), up=True)
    click('Mở đối soát QR', scroll=True)
    click('Xác nhận đã nhận tiền', scroll=True)
    wait(lambda: payment('confirm'), 'shop confirmation saved in API')
    click('Hoàn tất đơn', scroll=True)
    click('Xác nhận hoàn tất')
    wait(lambda: swiped_find('Đã giao thành công'), 'shop UI completed')
    screenshot('shop-completed-android.png')
    print('PASS Android 15: completion after ARRIVED was blocked before reconciliation and succeeded after PAID.')


if __name__ == '__main__':
    fixture = json.loads(Path(sys.argv[1]).read_text())
    try:
        student_qr(fixture['code'], fixture['student'])
        shop_reject_and_confirm(fixture['code'], fixture['shop'])
    except Exception:
        nodes = snapshot()
        labels = {(node.get('text') or node.get('content-desc')) for node in nodes
                  if node.get('class') != 'android.widget.EditText'
                  and node.get('password') != 'true'}
        print('Visible Android labels:', ', '.join(sorted(label for label in labels if label)))
        if nodes and not any(node.get('password') == 'true' for node in nodes):
            screenshot('android-failure.png')
        raise
