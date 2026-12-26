export const QUEUES = [
  "document-ingestion",
  "document-reprocessing",
  "document-deletion",
  "embedding-generation",
  "research-execution",
  "workflow-execution",
  "notifications",
] as const;

export type QueueName = (typeof QUEUES)[number];
