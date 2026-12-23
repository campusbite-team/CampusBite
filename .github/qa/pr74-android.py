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
UI_PATH = '/sdcard/pr74-qa-window.xml'
PROOF = Path(os.environ['PR74_PROOF'])


def adb(*args):
    result = subprocess.run(['adb', *args], capture_output=True, timeout=30, check=False)
    if result.returncode:
        raise RuntimeError(f'adb command failed: {args[0]} {args[1]}')
    return result.stdout


def shell(*args):
    return adb('shell', *args).decode(errors='replace')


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


def api(path, method='GET', token=None, body=None):
    headers = {'Content-Type': 'application/json'}
    if token:
        headers['Authorization'] = f'Bearer {token}'
    data = json.dumps(body).encode() if body is not None else None
    with urlopen(Request(ORIGIN + '/api/v1' + path, data, headers, method=method), timeout=12) as response:
        return json.load(response)


def token_for(role, password):
    return api('/auth/login', 'POST', body={
        'email': f'{role}1@example.invalid', 'password': password,
    })['accessToken']


def open_student(order):
    click('Đơn hàng')
    click(order['code'], contains=True)


def open_shop(order):
    click('Đơn hàng')
    click('Tất cả')
    click(f"Đơn {order['code']}")


def library_png():
    result = shell('content', 'query', '--uri', 'content://media/external/images/media',
                   '--projection', '_id:_display_name')
    return re.search(r'_id=(\d+),\s*_display_name=campusbite-qr-thu-[a-f0-9-]+\.png', result)


def read_saved_png(qr_payload):
    record = wait(library_png, 'saved PNG in MediaStore')
    uri = f'content://media/external/images/media/{record.group(1)}'
    png = adb('exec-out', 'content', 'read', '--uri', uri)
    assert png.startswith(b'\x89PNG\r\n\x1a\n')
    path = PROOF / 'decoded-qr-android.png'
    path.write_bytes(png)
    subprocess.run(['node', '-e', '''
      const assert = require('node:assert/strict');
      const fs = require('node:fs');
      const { PNG } = require('pngjs');
      const decode = require('jsqr');
      const png = PNG.sync.read(fs.readFileSync(process.argv[1]));
      const result = decode(new Uint8ClampedArray(png.data), png.width, png.height);
      assert.ok(result, 'QR in saved PNG did not decode');
      assert.equal(result.data, process.argv[2]);
    ''', str(path), qr_payload], check=True, timeout=15)


def verify_visible_amount(amount):
    screenshot('android13-reminder.png')
    subprocess.run(['node', '-e', '''
      const assert = require('node:assert/strict');
      const fs = require('node:fs');
      const { PNG } = require('pngjs');
      const image = PNG.sync.read(fs.readFileSync(process.argv[1]));
      const [left, top, right, bottom] = process.argv.slice(2).map(Number);
      let ink = 0;
      for (let y = top; y < Math.min(bottom, image.height); y++) {
        for (let x = left; x < Math.min(right, image.width); x++) {
          const index = 4 * (y * image.width + x);
          if (image.data[index] < 150 && image.data[index + 1] < 160) ink++;
        }
      }
      assert.ok(ink > 25, 'Payment amount is in the UI hierarchy but missing from the rendered frame');
    ''', str(PROOF / 'android13-reminder.png'), *map(str, bounds(amount))], check=True, timeout=15)


def acceptance(fixture):
    order = fixture['order']
    order_path = f"/orders/{order['id']}"
    shop_path = f"/shops/me/orders/{order['id']}"
    student_token = token_for('student', fixture['student'])
    shop_token = token_for('shop', fixture['shop'])
    assert int(shell('getprop', 'ro.build.version.sdk').strip()) == 33

    sign_in('student', fixture['student'])
    open_student(order)
    wait_text('Chờ quán nhận')
    assert find('Xem mã QR') is None, 'Pending order already has the payment CTA'
    api(shop_path, 'PATCH', token=shop_token, body={'status': 'PREPARING', 'etaMinutes': 20})
    wait_text('Xem mã QR')
    first_view = snapshot()
    reminder = find('Xem mã QR', enabled=True, screen=first_view)
    assert reminder is not None, 'QR is outside the first viewport'
    total = f"{order['total']:,}".replace(',', '.')
    amount = find(total, contains=True, screen=first_view)
    assert amount is not None, 'Amount is outside the first viewport'
    verify_visible_amount(amount)
    print('PASS Android 13: pending has no QR, accepted order shows amount and CTA before scrolling.')
    tap(reminder)
    wait_text('Mã QR thử nghiệm')
    click('Lưu ảnh QR', scroll=True)
    wait(lambda: swiped_find('Đã lưu ảnh QR vào thư viện.'), 'save feedback')
    payment = api(order_path + '/payment', token=student_token)
    read_saved_png(payment['qrPayload'])
    click('Chia sẻ ảnh QR', scroll=True)
    wait(lambda: 'ChooserActivity' in shell('dumpsys', 'activity', 'activities'), 'Android share sheet')
    screenshot('android13-share.png')
    shell('input', 'keyevent', '4')
    click('Sao chép số tiền', scroll=True)
    wait(lambda: swiped_find('Đã sao chép số tiền.'), 'amount copy feedback')
    click('Sao chép nội dung', scroll=True)
    wait(lambda: swiped_find('Đã sao chép nội dung.'), 'reference copy feedback')
    print('PASS Android 13: PNG saved to MediaStore and decodes to the API payload, PNG opens the share sheet, both copy actions report success.')

    click('Đã chuyển', scroll=True)
    wait(lambda: swiped_find('Đang kiểm tra thanh toán'), 'student sees REPORTED')
    sign_in('shop', fixture['shop'])
    open_shop(order)
    click('Mở đối soát QR', scroll=True)
    click('Từ chối đối soát', scroll=True)
    click('Lý do từ chối đối soát', scroll=True)
    enter('Chua thay giao dich thu')
    shell('input', 'keyevent', '4')
    click('Xác nhận từ chối đối soát', scroll=True)
    wait(lambda: api(order_path, token=student_token)['paymentStatus'] == 'UNPAID', 'shop rejected first report')

    sign_in('student', fixture['student'])
    open_student(order)
    click('Xem mã QR')
    click('Đã chuyển', scroll=True)
    wait(lambda: swiped_find('Đang kiểm tra thanh toán'), 'student reported again')
    sign_in('shop', fixture['shop'])
    open_shop(order)
    click('Mở đối soát QR', scroll=True)
    click('Xác nhận đã nhận tiền', scroll=True)
    wait(lambda: api(order_path, token=student_token)['paymentStatus'] == 'PAID', 'shop confirmed second report')

    sign_in('student', fixture['student'])
    open_student(order)
    wait(lambda: swiped_find('Đã thanh toán'), 'student sees PAID on reopen')
    assert find('Xem mã QR') is None, 'Paid order still shows the payment CTA'
    screenshot('android13-paid.png')
    print('PASS Android 13: two roles, report, reject, visible reminder, report again, confirm, and paid on reopen.')


if __name__ == '__main__':
    fixture = json.loads(Path(sys.argv[1]).read_text())
    try:
        acceptance(fixture)
    except Exception:
        nodes = snapshot()
        labels = {node.get('text') or node.get('content-desc') for node in nodes
                  if node.get('class') != 'android.widget.EditText' and node.get('password') != 'true'}
        print('Visible Android labels:', ', '.join(sorted(label for label in labels if label)))
        if nodes and not any(node.get('password') == 'true' for node in nodes):
            screenshot('android-failure.png')
        raise
