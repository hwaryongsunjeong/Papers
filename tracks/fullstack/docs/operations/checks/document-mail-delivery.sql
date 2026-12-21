-- @mail_id is the application's parent-mail ID, not an SES message ID.
WITH evidence AS (
  SELECT
    m.status, m.delivery_status,
    COUNT(e.id) AS received_events,
    COUNT(IF(BINARY e.provider_message_id = BINARY m.provider_message_id,1,NULL)) AS matched_events,
    COUNT(IF(BINARY e.provider_message_id = BINARY m.provider_message_id AND e.event_type = 'delivery',1,NULL)) AS matched_deliveries,
    COUNT(IF(BINARY e.provider_message_id = BINARY m.provider_message_id AND e.event_type IN ('bounce','complaint','reject'),1,NULL)) AS matched_adverse_events
  FROM document_parent_mail m
  LEFT JOIN document_parent_mail_delivery_event e ON e.mail_id = m.id
  WHERE m.id = @mail_id
  GROUP BY m.id, m.status, m.delivery_status
)
SELECT /*+ MAX_EXECUTION_TIME(5000) */ evidence.*,
  CASE
    WHEN matched_adverse_events > 0 OR delivery_status IN ('bounced','rejected','complained') THEN 'adverse'
    WHEN received_events <> matched_events THEN 'check_correlation'
    WHEN status = 'sent' AND delivery_status = 'delivered' AND matched_deliveries > 0 THEN 'server_delivered'
    WHEN status IN ('failed','blocked','cancelled') THEN 'not_sent_or_unknown'
    ELSE 'unconfirmed'
  END AS server_evidence
FROM evidence;
