# Interview Assistant (Phase 10: Advanced Interview Metrics)

An advanced, real-time video interview support system that provides visual, vocal, and linguistic metrics, semantic job description matching (JD-Fit), and composite intelligence quotients. 

All analysis components are carefully optimized for efficiency and compliance, using a blend of serverless Edge Functions (Groq/OpenRouter) and local client/server computations (MediaPipe, Web Audio API, Librosa) to achieve zero usage fees where possible.

---

## 🚀 Key Features

### 1. Advanced Metrics & Processing
*   **Linguistic Metrics (Groq LLM-Based)**:
    *   **STAR Completeness**: Automatically extracts and scores the completeness of **Situation, Task, Action, and Result** elements, displaying a visual percentage index.
    *   **Grammar & Clarity**: Rubric-based evaluation of grammatical correctness and clarity of delivery.
    *   **On-Topic Relevance**: Measures how directly the candidate answered the preceding interviewer question (0.0 to 1.0).
    *   **Jargon Appropriateness**: Dynamic vocab/terminology check matching the job description's seniority level (Junior vs. Mid vs. Senior).
    *   **Storytelling / Narrative Score**: Evaluates structured narrative flow for experiential questions, defaulting to `N/A` for factual segments.
*   **Vocal Metrics (Web Audio API + Librosa)**:
    *   **Speech Rate (WPM)**: Real-time candidate words-per-minute estimation.
    *   **Filler Word Frequency**: Tracks filler counts ("um", "uh", "like") per minute.
    *   **Vocal Stress Index**: Local autocorrelation pitch analysis mapped against a rolling individual baseline to mark low/medium/high stress.
    *   **Articulation Clarity**: Spectral contrast analysis computed locally by the audio service.
    *   **Enthusiasm / Modulation**: Dynamic modulation score (0-100) blending pitch range variance and standardized energy variance.
*   **Visual Metrics (MediaPipe Client-Side)**:
    *   **Eye Contact & Attention**: Percentage tracking of head/gaze center-screen alignment.
    *   **Blink Rate**: Tracks blinks-per-minute, alerting on anomalies (fatigue, hyper-arousal).
    *   **Engagement Score**: Derived attention score based on facial mesh variations.

### 2. Semantic JD-Fit Matching
*   Extracts required/nice-to-have skills and responsibilities from a Job Description.
*   Scores candidate responses in real time using semantic embeddings (**OpenRouter `text-embedding-3-small`**).
*   **Graceful Fallback**: Automatically switches to **Groq Chat Rubrics** if OpenRouter limits are hit or the API fails.

### 3. Composite Intelligence Indexes
*   **Communication Quotient (CQ)**: Balanced representation of lexical diversity, coherence, specificity, and filler word usage.
*   **EQ Index**: Tracks emotional stability, composure, smile frequency, and assertive language.
*   **AQ / Composure**: Adaptive index scoring stress resilience and response latency.
*   **Curiosity / CQ Index**: Tracks candidate curiosity via questions asked and elaboration depth.
*   **Overall Fit**: Custom weighted formula (50% JD-Fit, 50% Soft-Skills Composites) providing a holistic rating.

### 4. Safety, Security & Compliance
*   **Consent Gates**: Explicit check-boxes gate all visual recording, AI analysis, and facial metrics. Gating logic runs client-side; no data is generated or stored if consent is denied.
*   **Zero-Fee Vocal Processing**: Deep voice features (contrast, energy, pitch) are processed on a free local server using Librosa, avoiding expensive cloud audio APIs.
*   **Score Calibration & Transparency**: A dedicated audit logging table stores model versions, weights configuration, and run context to avoid algorithmic bias.

---

## 📁 Repository Structure

```
├── audio-service/             # Local Python microservice for heavy signal processing
│   ├── main.py                # FastAPI server hosting Librosa metrics calculations
│   └── requirements.txt       # Python dependencies
├── docs/                      # Technical references & architectural documents
│   ├── architecture.md        # System flow, rate limits, and failure modes
│   ├── compliance.md          # Privacy compliance, RLS, and consent policies
│   └── metrics_reference.md   # Explanation of heuristics & composite weights
├── supabase/                  # Serverless Database & Edge Functions
│   ├── migrations/            # SQL migration scripts (table schemas & RLS policies)
│   └── functions/             # Deno Edge Functions
│       ├── compute-metrics/   # Linguistic parsing & Groq Rubric calling
│       ├── store-vocal-metrics/# Receives and updates vocal metrics tables
│       ├── transcript-relay/  # Pipes speech segments from client to DB & triggers AI
│       └── ...
└── src/                       # Frontend Web Application (React + Vite + TypeScript)
    ├── components/dashboard/  # Tab components (Linguistic, Vocal, Visual, JD-Fit, etc.)
    ├── hooks/                 # Custom React hooks (polling, audio capture, MediaPipe)
    ├── stores/                # Zustand global state modules
    └── tests/                 # Automated test suite (consent gating, audit checks)
```

---

## 🛠️ Installation & Setup

### 1. Prerequisites
*   [Node.js](https://nodejs.org/) (v20+ recommended)
*   [Python 3.10+](https://www.python.org/)
*   [Supabase CLI](https://supabase.com/docs/guides/cli) (or a hosted Supabase account)

### 2. Frontend Configuration
Clone the repository and install npm packages:
```bash
npm install
```
Create a `.env` file in the root directory:
```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anonymous_key
```

### 3. Local Audio Service Setup
Navigate to the `audio-service/` folder, set up a virtual environment, and install dependencies:
```bash
cd audio-service
python -m venv venv
# On Windows:
.\venv\Scripts\activate
# On macOS/Linux:
source venv/bin/activate

pip install -r requirements.txt
```
Start the FastAPI local microservice:
```bash
python main.py
```
The service will run locally on `http://localhost:8001` with zero usage cost.

### 4. Supabase Setup & Migrations

Initialize and run database migrations using the Supabase CLI, or copy-paste SQL scripts from `supabase/migrations/` directly into the Supabase SQL editor in your project dashboard.

**Phase 17 (Auth & RBAC):** See [docs/auth.md](docs/auth.md) for profiles, RLS policies, practice session isolation, and environment variable setup.

Make sure the following environment variables are set in your Supabase project (Edge Function Secrets):
*   `GROQ_API_KEY`: Your Groq developer key.
*   `DEEPGRAM_API_KEY`: Key for real-time speech-to-text transcription.
*   `OPENROUTER_API_KEY` (Optional): Key for semantic job embeddings.

Deploy the edge functions:
```bash
supabase functions deploy compute-metrics
supabase functions deploy store-vocal-metrics
supabase functions deploy transcript-relay
```

---

## 💻 Running the Application

1.  Start the Python audio service:
    ```bash
    cd audio-service
    .\venv\Scripts\activate
    python main.py
    ```
2.  In a separate terminal, launch the Vite React application:
    ```bash
    npm run dev
    ```
3.  Open the local browser URL (e.g., `http://localhost:5173`) to test the interface.

---

## 🧪 Testing

The frontend contains an automated test runner designed to verify privacy consent gating, database updates, and scoring model audit compliance.

To run the automated tests:
1.  Launch the application using `npm run dev`.
2.  Append `?testMode=true` to your URL in the browser (e.g., `http://localhost:5173/interview/some-session-id?testMode=true`).
3.  The test harness will run and output assertions directly to the developer console, validating that:
    *   No visual metrics are collected or stored in the database if the user denies visual consent.
    *   Composites remain uncalculated if AI analysis consent is missing.
    *   The database audit logs record the correct model parameters to support algorithmic transparency.
