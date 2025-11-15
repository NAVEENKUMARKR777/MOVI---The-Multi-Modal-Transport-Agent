from __future__ import annotations

from fastapi import FastAPI, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .database import get_session
from . import models, schemas, crud
from .seed_data import seed
from .langgraph_agent import run_agent
from .vision import extract_trip_from_image

app = FastAPI(title="Movi Assistant API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def startup_event():
    seed()


@app.get("/api/stops", response_model=list[schemas.StopSchema])
def list_stops():
    with get_session() as session:
        return session.query(models.Stop).all()


@app.get("/api/paths", response_model=list[schemas.PathSchema])
def list_paths():
    with get_session() as session:
        paths = session.query(models.Path).all()
        payload = []
        for path in paths:
            payload.append(
                schemas.PathSchema(
                    id=path.id,
                    name=path.name,
                    ordered_stop_ids=[int(stop_id) for stop_id in path.ordered_stop_ids.split(",")],
                )
            )
        return payload


@app.get("/api/routes", response_model=list[schemas.RouteSchema])
def list_routes():
    with get_session() as session:
        return session.query(models.Route).all()


@app.get("/api/trips")
def list_trips():
    with get_session() as session:
        items = []
        for trip, route, deployment, vehicle, driver in crud.get_trips_with_details(session):
            items.append(
                {
                    "trip": schemas.TripSchema.model_validate(trip).model_dump(),
                    "route": schemas.RouteSchema.model_validate(route).model_dump(),
                    "deployment": schemas.DeploymentSchema.model_validate(deployment).model_dump() if deployment else None,
                    "vehicle": schemas.VehicleSchema.model_validate(vehicle).model_dump() if vehicle else None,
                    "driver": schemas.DriverSchema.model_validate(driver).model_dump() if driver else None,
                }
            )
        return items


@app.post("/api/agent", response_model=schemas.AgentResponse)
def agent_endpoint(payload: schemas.AgentRequest):
    data = run_agent(payload.message, payload.current_page, payload.session_id)
    return schemas.AgentResponse(**data)


@app.post("/api/agent/image", response_model=schemas.AgentResponse)
async def agent_image_endpoint(
    current_page: str = Form(...),
    session_id: str | None = Form(None),
    file: UploadFile = File(...),
    message: str | None = Form(None),
):
    bytes_data = await file.read()
    trip_name = extract_trip_from_image(bytes_data, file.filename)
    if not trip_name:
        return JSONResponse(status_code=400, content={"detail": "Unable to read screenshot"})
    
    # If user provided a message, use it and replace "this trip" with the identified trip
    # Otherwise, default to removing vehicle from the identified trip
    if message:
        user_message = message.strip()
        # Replace references to "this trip" with the actual trip name
        if "this trip" in user_message.lower():
            user_message = user_message.replace("this trip", trip_name)
            user_message = user_message.replace("This trip", trip_name)
        # If trip name not already in message, append it for entity detection
        if trip_name.lower() not in user_message.lower():
            user_message = f"{user_message} ({trip_name})"
    else:
        # Default action: remove vehicle from identified trip
        user_message = f"Remove the vehicle from {trip_name}"
    
    data = run_agent(user_message, current_page, session_id)
    return schemas.AgentResponse(**data)


@app.get("/api/health")
def health():
    return {"status": "ok"}
