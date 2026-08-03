-- Interview engine tables

CREATE TYPE question_type_enum AS ENUM ('TECHNICAL', 'BEHAVIORAL', 'EXPERIENTIAL', 'SITUATIONAL');
CREATE TYPE question_difficulty_enum AS ENUM ('EASY', 'MEDIUM', 'HARD');
CREATE TYPE session_status_enum AS ENUM ('DRAFT', 'IN_PROGRESS', 'COMPLETED', 'EXPIRED');

CREATE TABLE interview_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    status session_status_enum NOT NULL DEFAULT 'DRAFT',
    config_json JSONB NOT NULL DEFAULT '{}',
    total_questions INT NOT NULL DEFAULT 0,
    completed_questions INT NOT NULL DEFAULT 0,
    overall_score DECIMAL(4, 1),
    created_at TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
    deleted_at TIMESTAMPTZ(6),

    CONSTRAINT chk_total_questions CHECK (total_questions >= 0 AND total_questions <= 20),
    CONSTRAINT chk_completed_questions CHECK (completed_questions >= 0)
);

CREATE TABLE interview_questions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL REFERENCES interview_sessions(id) ON DELETE CASCADE,
    question_text TEXT NOT NULL,
    type question_type_enum NOT NULL,
    difficulty question_difficulty_enum NOT NULL DEFAULT 'MEDIUM',
    order_index INT NOT NULL,
    context_json JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ(6) NOT NULL DEFAULT now(),

    CONSTRAINT chk_order_index CHECK (order_index >= 0)
);

CREATE TABLE interview_answers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_question_id UUID NOT NULL REFERENCES interview_questions(id) ON DELETE CASCADE,
    answer_text TEXT NOT NULL,
    score DECIMAL(4, 1),
    dimensions_json JSONB DEFAULT '{}',
    strengths_json JSONB DEFAULT '[]',
    weaknesses_json JSONB DEFAULT '[]',
    suggestions_json JSONB DEFAULT '[]',
    created_at TIMESTAMPTZ(6) NOT NULL DEFAULT now(),

    CONSTRAINT chk_score CHECK (score >= 0 AND score <= 100)
);

CREATE INDEX idx_interview_sessions_user_id ON interview_sessions(user_id);
CREATE INDEX idx_interview_sessions_status ON interview_sessions(status);
CREATE INDEX idx_interview_sessions_deleted_at ON interview_sessions(deleted_at);
CREATE INDEX idx_interview_questions_session_id ON interview_questions(session_id);
CREATE INDEX idx_interview_questions_order ON interview_questions(session_id, order_index);
CREATE INDEX idx_interview_answers_session_question_id ON interview_answers(session_question_id);

-- Partial index: only active (non-deleted) sessions
CREATE INDEX idx_interview_sessions_active ON interview_sessions(user_id, status) WHERE deleted_at IS NULL;