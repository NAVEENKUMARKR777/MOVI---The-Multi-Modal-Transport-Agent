# MOVI – The Multi Modal Transport Agent

A two-page MoveInSync Shuttle admin console clone featuring a multimodal, LangGraph-powered assistant named **Movi**. Transport managers can monitor dynamic bus operations on the busDashboard, maintain static assets on the manageRoute page, and chat with Movi using text, voice input, or annotated screenshots.

## Repository Layout

```
backend/
  app/
    config.py            # pydantic settings
    database.py          # SQLAlchemy engine/session helpers
    models.py            # Stop → Path → Route → Trip relational schema
    crud.py              # Focused data helpers
    seed_data.py         # Deterministic dummy dataset
    langgraph_agent.py   # LangGraph state graph + tool orchestration
    vision.py            # Simple OCR/filename helper for screenshot intents
    state_store.py       # In-memory confirmation/context store
    main.py              # FastAPI app (REST + agent endpoints)
frontend/
  src/
    pages/BusDashboard.tsx & ManageRoute.tsx  # pixel-aligned UI clones
    components/MoviChat.tsx                   # chat dock w/ voice + TTS + upload
    hooks/useMoviAgent.ts                     # agent orchestration hook
    api/*.ts                                  # Axios helpers
```

## Backend Architecture & LangGraph Design

- **Tech stack:** FastAPI + SQLAlchemy (SQLite) + LangGraph 0.1 + uv (package management).
- **Data model:** Implements the Stop → Path → Route → Trip hierarchy plus Vehicles, Drivers, Deployments. `seed_data.py` recreates the DB on every startup to keep screenshots and UI predictable.
- **Agent State:** `AgentState` (TypedDict) tracks `message`, `current_page`, `intent`, `entities`, `awaiting_confirmation`, `consequence_note`, `tool_result`, and persisted `memory` (per-session via `state_store.py`).

### LangGraph Flow Diagram

```mermaid
graph TD
    START([User Input:<br/>Text/Voice/Image]) --> detect_intent[detect_intent]
    
    detect_intent --> |Has Intent| check_consequence[check_consequence]
    detect_intent --> |No Intent/Help Request| finalize[finalize]
    
    check_consequence --> |Requires Confirmation<br/>e.g., bookings > 0%| get_confirmation[get_confirmation]
    check_consequence --> |No Consequences| execute_action[execute_action]
    
    get_confirmation --> |User Confirms| finalize
    execute_action --> |Action Complete| finalize
    
    finalize --> END([Response to User])
    
    style detect_intent fill:#e1f5ff
    style check_consequence fill:#fff4e1
    style get_confirmation fill:#ffe1e1
    style execute_action fill:#e1ffe1
    style finalize fill:#f0e1ff
```

### Graph Nodes Explained

1. **`detect_intent`** – Entry point that:
   - Merges stored memory from previous interactions
   - Extracts entities (trip names, vehicle IDs, etc.) from the message
   - Maps user intent to one of 12 available actions
   - Provides context-aware help responses based on `current_page` (busDashboard vs manageRoute)
   - Handles confirmation replies (yes/no) for pending actions
   - Routes to `check_consequence` if intent detected, or `finalize` if no intent/help request

2. **`check_consequence`** – "Tribal Knowledge" node that:
   - Checks for business logic hazards (e.g., removing vehicle from booked trip)
   - Queries database for booking percentages and trip status
   - Sets `requires_confirmation` flag if consequences detected
   - Conditionally routes to `get_confirmation` (if confirmation needed) or `execute_action` (if safe to proceed)

3. **`get_confirmation`** – User confirmation node that:
   - Presents consequence warning to user
   - Includes context-aware page information
   - Pauses graph execution and persists state to memory
   - Waits for user's yes/no response (handled in next `detect_intent` call)

4. **`execute_action`** – Action execution node that:
   - Dispatches to one of 12 registered tool handlers
   - Performs database operations (CRUD, queries, etc.)
   - Returns tool results to state

5. **`finalize`** – Response builder that:
   - Constructs final response text from tool results or confirmation messages
   - Adds context-aware notes based on `current_page`
   - Generates page-specific suggested actions
   - Persists memory for follow-up interactions
   - Returns response to user

### Conditional Edges

- **`route_after_intent`**: Routes from `detect_intent` to either `check_consequence` (if intent found) or `finalize` (if no intent/help request)
- **`route_after_consequence`**: Routes from `check_consequence` to either `get_confirmation` (if `requires_confirmation` is True) or `execute_action` (if safe to proceed)

### Tools/Actions (12 Total)

1. `count_unassigned_vehicles` – Count trips without vehicle assignments
2. `trip_status` – Get status and booking percentage for a trip
3. `list_path_stops` – List all stops in a path
4. `list_routes_for_path` – Show all routes using a specific path
5. `assign_vehicle` – Assign vehicle and driver to a trip
6. `remove_vehicle` – Remove vehicle from a trip (triggers Tribal Knowledge flow)
7. `create_stop` – Create a new stop
8. `create_path` – Create a new path with ordered stops
9. `create_route` – Create a new route from a path
10. `list_trips_for_route` – List all trips for a route
11. `list_unassigned_trips` – List trips without vehicle assignments
12. `list_drivers` – List all available drivers

### Context-Aware Features

- **Page-Specific Help**: When users ask for help, responses are tailored to the current page (busDashboard for dynamic operations, manageRoute for static assets)
- **Context-Aware Suggestions**: Suggested actions change based on `current_page`
- **Context Notes in Responses**: Responses include contextual information about the current page when relevant
- **Page-Aware Guidance**: If intent is unclear, the agent provides page-specific guidance

### Multimodal Flow

- **Image Input**: `/api/agent/image` uses `vision.extract_trip_from_image()` (Pillow + optional Tesseract OCR) to identify trips from screenshots. The image-derived instruction is routed through the same LangGraph pipeline, so uploading a screenshot of "Bulk – 00:01" automatically triggers the tribal-knowledge confirmation flow.
- **Voice/TTS**: Handled on the frontend using Web Speech API. FastAPI endpoints remain stateless besides the session store, so every modality (text/voice/image) converges before hitting the graph.

## Frontend Architecture

- **Stack:** Vite + React + TypeScript + React Router + Axios.
- **Pixel recreation:** `busDashboard` and `manageRoute` pages mimic the provided PNGs (color tokens, pills, compact tables, footer controls, sidebar icons, etc.).
- **Context-aware Movi:** `MoviChat` is rendered on both pages and passes `currentPage` to the agent. The agent uses this context to:
  - Provide page-specific help responses
  - Generate context-aware suggested actions
  - Add contextual notes to responses
  - Guide users with page-relevant information
- **Voice + TTS + Upload:** The chat dock surfaces browser SpeechRecognition (where available), Web Speech TTS, and an image-upload CTA wired into the backend multimodal endpoint.

## Running Locally

### Prerequisites

- **Python 3.8+** installed
- **Node.js 18+** and npm installed
- **uv** (fast Python package installer) - Install from [uv.astral.sh](https://github.com/astral-sh/uv) or via:
  ```bash
  # macOS/Linux
  curl -LsSf https://astral.sh/uv/install.sh | sh
  
  # Windows (PowerShell)
  powershell -c "irm https://astral.sh/uv/install.ps1 | iex"
  ```

1. **Backend**
   ```bash
   cd backend
   uv venv                    # Create virtual environment
   source .venv/bin/activate  # On Windows: .venv\Scripts\activate
   uv pip install -r requirements.txt
   uvicorn app.main:app --reload --port 8000
   ```
   
   **Alternative (using uv run):**
   ```bash
   cd backend
   uv run uvicorn app.main:app --reload --port 8000
   ```
   
   - The startup hook seeds `movidb.sqlite`. Remove the file to reseed manually.
   - Environment variables: set `OPENAI_API_KEY` if you later plug in a real LLM (not required for this rules-based demo).
   - For the screenshot → intent feature, install the [Tesseract](https://github.com/tesseract-ocr/tesseract) binary so `pytesseract` can read arbitrary images. Without it, the helper still handles the provided PNG via filename hints.

2. **Frontend**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   - Vite proxies `/api` to `http://localhost:8000`, so keep the backend running.
   - `npm run build` creates a production bundle in `frontend/dist`.

## Demo Checklist (video requirement)

Record a 2–5 min screencast covering:
1. Navigating both pages and showing their parity with `busDashboard.png` & `manageRoute.png`.
2. Asking Movi to remove a booked vehicle (observe the consequence confirmation, then approve/deny).
3. Uploading the provided screenshot to trigger the same flow via the vision tool.
4. Requesting static help on the manageRoute page (e.g., "List all routes that use Path-1" or "Help me create a new route") to demonstrate context-aware responses.
5. Demonstrating voice input + spoken responses.

## Testing & Linting

- **Frontend:** `npm run build` (already green) compiles TypeScript and bundles with Vite. Adjust ESLint/Vitest config if you add tests.
- **Backend:** Use FastAPI’s `/docs` to exercise the REST + agent endpoints. Run `uvicorn app.main:app --reload` during development.

## Next Steps / Enhancements

- Swap the heuristic intent detection with a proper LLM via LangChain + OpenAI, wiring it into the same LangGraph state.
- Persist sessions (e.g., Redis) instead of the in-memory `state_store`.
- Replace the static Google-map placeholder with a real Mapbox embed.
- Add CRUD modals on manageRoute and implement real pagination.
