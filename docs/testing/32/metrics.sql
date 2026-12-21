-- Standard SQL for a GA4 daily export. Replace the table and select a day range, build and traffic.
DECLARE first_day STRING DEFAULT '20261221';
DECLARE last_day STRING DEFAULT '20261221';
DECLARE chosen_build STRING DEFAULT '1.0.0';
DECLARE chosen_traffic STRING DEFAULT 'test';

CREATE TEMP TABLE sample AS
SELECT event_name,
  (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'attempt_id') AS attempt_id,
  (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'endpoint') AS endpoint,
  (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'outcome') AS outcome
FROM `YOUR_PROJECT.analytics_PROPERTY_ID.events_*`
WHERE _TABLE_SUFFIX BETWEEN first_day AND last_day
  AND event_name IN ('checkout_started', 'order_created', 'api_call')
  AND (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'traffic') = chosen_traffic
  AND (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'build_version') = chosen_build;

-- Require both events in the same scope. Late successes are excluded from this window.
WITH attempts AS (
  SELECT attempt_id, COUNTIF(event_name = 'order_created') > 0 AS placed
  FROM sample
  WHERE attempt_id IS NOT NULL
  GROUP BY attempt_id
  HAVING COUNTIF(event_name = 'checkout_started') > 0
)
SELECT COUNT(*) AS started, COUNTIF(placed) AS created,
  SAFE_DIVIDE(COUNTIF(placed), COUNT(*)) AS success_rate
FROM attempts;

SELECT COALESCE(endpoint, 'all') AS endpoint,
  COUNT(*) AS calls_including_cancellations,
  COUNTIF(outcome = 'canceled') AS canceled,
  COUNTIF(outcome NOT IN ('ok', 'canceled')) AS errors,
  COUNTIF(outcome = 'timeout') AS timeouts,
  COUNTIF(outcome = 'offline') AS offline,
  SAFE_DIVIDE(COUNTIF(outcome NOT IN ('ok', 'canceled')), COUNTIF(outcome != 'canceled')) AS error_rate
FROM sample
WHERE event_name = 'api_call'
GROUP BY GROUPING SETS ((endpoint), ());

SELECT endpoint, outcome, COUNT(*) AS calls
FROM sample
WHERE event_name = 'api_call'
GROUP BY endpoint, outcome;
