-- @mail_id is the application's parent-mail ID, not an SES message ID.
SELECT /*+ MAX_EXECUTION_TIME(5000) */
  m.status, m.delivery_status,
  COUNT(e.id) AS received_events,
  COUNT(IF(BINARY e.provider_message_id = BINARY m.provider_message_id,1,NULL)) AS matched_events,
  COUNT(IF(BINARY e.provider_message_id = BINARY m.provider_message_id AND e.event_type = 'delivery',1,NULL)) AS matched_deliveries,
  COUNT(IF(BINARY e.provider_message_id = BINARY m.provider_message_id AND e.event_type IN ('bounce','complaint','reject'),1,NULL)) AS matched_adverse_events
FROM document_parent_mail m
LEFT JOIN document_parent_mail_delivery_event e ON e.mail_id = m.id
WHERE m.id = @mail_id
GROUP BY m.id, m.status, m.delivery_status;
