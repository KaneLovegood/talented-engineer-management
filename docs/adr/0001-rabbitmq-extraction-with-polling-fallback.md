# Use RabbitMQ for extraction transport with a polling fallback

AI-assisted achievement intake persists the batch and extraction jobs in MongoDB as the source of truth, then uses the durable `achievement.exchange` request/result queues with publisher confirms, manual acknowledgements, and a dead-letter queue for worker transport. The existing lease-based HTTP polling path remains enabled when `RABBITMQ_URL` is absent or publishing fails, because database-backed jobs must stay processable during broker outages and local development must not require RabbitMQ.

