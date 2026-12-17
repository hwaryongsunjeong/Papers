output "rds_endpoint" {
  description = "RDS MySQL 엔드포인트 주소"
  value       = aws_db_instance.main.address
}

output "rds_master_secret_arn" {
  description = "RDS 마스터 자격 증명이 저장된 Secrets Manager ARN"
  value       = aws_db_instance.main.master_user_secret[0].secret_arn
}

output "app_s3_bucket_names" {
  description = "서비스별 비공개 S3 버킷 이름 목록"
  value       = { for k, v in aws_s3_bucket.app : k => v.id }
}

output "sns_topic_arns" {
  description = "서비스 이벤트 SNS 토픽 ARN 목록"
  value       = { for k, v in aws_sns_topic.events : k => v.arn }
}

output "sqs_queue_urls" {
  description = "소비자 SQS 큐 URL 목록"
  value       = { for k, v in aws_sqs_queue.consumer : k => v.url }
}

output "doc_export_jobs_queue_url" {
  description = "doc_export 비동기 워커 작업 SQS 큐 URL"
  value       = aws_sqs_queue.doc_export_jobs.url
}

output "ses_identity_arn" {
  description = "SES 도메인 신원 ARN"
  value       = aws_sesv2_email_identity.domain.arn
}

output "rds_bastion_instance_id" {
  description = "SSM Session Manager RDS 포트포워딩용 Bastion EC2 인스턴스 ID"
  value       = aws_instance.rds_bastion.id
}
