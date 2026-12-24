CREATE TABLE IF NOT EXISTS limited_edition_applications_v1 (
  receipt TEXT PRIMARY KEY NOT NULL,
  message_id TEXT NOT NULL UNIQUE,
  received_at TEXT NOT NULL,
  sender_email TEXT NOT NULL,
  reply_email TEXT NOT NULL,
  form_json TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('QA_TEST','INCOMPLETE','REVIEW_REQUIRED','PENDING_REVIEW')),
  is_test INTEGER NOT NULL CHECK(is_test IN (0,1))
);
