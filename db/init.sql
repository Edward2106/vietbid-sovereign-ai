-- Enable pgvector extension for sovereign RAG embeddings
CREATE EXTENSION IF NOT EXISTS vector;

-- Tenders table: uploaded HSMT (Ho So Moi Thau) records
CREATE TABLE IF NOT EXISTS tenders (
    id SERIAL PRIMARY KEY,
    filename VARCHAR(512) NOT NULL,
    status VARCHAR(64) NOT NULL DEFAULT 'uploaded',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Tender chunks table: parsed HSMT clauses + 1536-dim vector embeddings
CREATE TABLE IF NOT EXISTS tender_chunks (
    id SERIAL PRIMARY KEY,
    tender_id INTEGER NOT NULL REFERENCES tenders(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    embedding vector(1536)
);

CREATE INDEX IF NOT EXISTS idx_tender_chunks_tender_id ON tender_chunks(tender_id);

-- Audit logs table: pre-flight audit & compliance check results
CREATE TABLE IF NOT EXISTS audit_logs (
    id SERIAL PRIMARY KEY,
    tender_id INTEGER REFERENCES tenders(id) ON DELETE SET NULL,
    result_json JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_tender_id ON audit_logs(tender_id);
