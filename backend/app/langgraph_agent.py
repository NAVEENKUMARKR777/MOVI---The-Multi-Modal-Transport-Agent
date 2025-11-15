from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Callable, TypedDict

from langgraph.graph import StateGraph, END

from .database import get_session
from . import models, crud
from .state_store import global_store
from .vision import extract_trip_from_image


class AgentState(TypedDict, total=False):
    message: str
    current_page: str
    session_id: str | None
    intent: str | None
    entities: dict[str, Any]
    requires_confirmation: bool
    awaiting_confirmation: bool
    confirmation: str | None
    consequence_note: str | None
    tool_result: dict[str, Any] | None
    response: str | None
    suggested_actions: list[str]
    memory: dict[str, Any]


@dataclass
class Action:
    key: str
    handler: Callable[[dict[str, Any]], dict[str, Any]]
    description: str


def _load_memory(state: AgentState) -> AgentState:
    session_id = state.get("session_id")
    memory = global_store.get(session_id)
    merged = {**memory, **{k: v for k, v in state.items() if k not in ("memory",)}}
    merged["memory"] = memory
    return merged  # type: ignore[return-value]


def _detect_entities(message: str) -> dict[str, Any]:
    lowered = message.lower()
    entities: dict[str, Any] = {}
    with get_session() as session:
        trips = crud.get_all(session, models.Trip)
        paths = crud.get_all(session, models.Path)
        routes = crud.get_all(session, models.Route)
        vehicles = crud.get_all(session, models.Vehicle)
        drivers = crud.get_all(session, models.Driver)

    for trip in trips:
        if trip.display_name.lower() in lowered:
            entities["trip_name"] = trip.display_name
            entities["trip_id"] = trip.id
            break

    for path in paths:
        if path.name.lower() in lowered:
            entities["path_name"] = path.name
            entities["path_id"] = path.id
            break

    for route in routes:
        if route.display_name.lower() in lowered:
            entities["route_name"] = route.display_name
            entities["route_id"] = route.id
            break

    for vehicle in vehicles:
        if vehicle.license_plate.lower() in lowered:
            entities["vehicle_id"] = vehicle.id
            entities["vehicle_name"] = vehicle.license_plate
            break

    for driver in drivers:
        if driver.name.lower() in lowered:
            entities["driver_id"] = driver.id
            entities["driver_name"] = driver.name
            break

    return entities


def _get_page_context(current_page: str) -> dict[str, str]:
    """Returns context-aware information based on the current page."""
    if current_page == "busDashboard":
        return {
            "page_name": "Bus Dashboard",
            "description": "dynamic operations on trips and vehicles",
            "focus": "trips, vehicles, drivers, and deployments",
            "examples": "assign vehicles, check trip status, remove vehicles from trips",
        }
    elif current_page == "manageRoute":
        return {
            "page_name": "Manage Route",
            "description": "static assets like stops, paths, and routes",
            "focus": "stops, paths, and routes",
            "examples": "create stops, create paths, list routes for a path",
        }
    return {
        "page_name": "the application",
        "description": "transport operations",
        "focus": "transport management",
        "examples": "managing trips, routes, and vehicles",
    }


def detect_intent(state: AgentState) -> AgentState:
    state = _load_memory(state)
    message = state.get("message", "")
    lowered = message.lower()
    memory = state.get("memory", {})
    current_page = state.get("current_page", "")

    # Confirmation flow
    if memory.get("awaiting_confirmation"):
        if any(word in lowered for word in ["yes", "confirm", "do it", "proceed"]):
            state["intent"] = memory.get("pending_intent")
            state["entities"] = memory.get("pending_entities", {})
            state["confirmation"] = "yes"
            state["awaiting_confirmation"] = False
            memory["awaiting_confirmation"] = False
            return state
        if any(word in lowered for word in ["no", "stop", "cancel"]):
            state["intent"] = None
            state["response"] = "Okay, I will leave the trip unchanged."
            memory["awaiting_confirmation"] = False
            global_store.set(state.get("session_id"), memory)
            return state

    # Context-aware help responses
    if any(word in lowered for word in ["help", "what can you do", "how can you help", "what do you do"]):
        context = _get_page_context(current_page)
        help_text = (
            f"I'm Movi, your transport operations assistant. You're currently on the {context['page_name']}, "
            f"which focuses on {context['description']}. I can help you with {context['focus']}. "
            f"For example, I can {context['examples']}. "
            f"Just ask me what you need, and I'll guide you through it!"
        )
        state["intent"] = None
        state["response"] = help_text
        return state

    entities = _detect_entities(message)
    intent: str | None = None

    if "vehicles not assigned" in lowered or "vehicle not assigned" in lowered:
        intent = "count_unassigned_vehicles"
    elif "status" in lowered and "trip" in lowered:
        intent = "trip_status"
    elif "list" in lowered and "stops" in lowered:
        intent = "list_path_stops"
    elif "routes" in lowered and ("path" in lowered or "path-" in lowered):
        intent = "list_routes_for_path"
    elif "assign" in lowered and "vehicle" in lowered:
        intent = "assign_vehicle"
    elif "remove" in lowered and "vehicle" in lowered:
        intent = "remove_vehicle"
    elif "create" in lowered and "stop" in lowered:
        intent = "create_stop"
    elif "create" in lowered and "path" in lowered:
        intent = "create_path"
    elif "create" in lowered and "route" in lowered:
        intent = "create_route"
    elif "trips" in lowered and "route" in lowered:
        intent = "list_trips_for_route"
    elif "unassigned trips" in lowered:
        intent = "list_unassigned_trips"
    elif "drivers" in lowered:
        intent = "list_drivers"

    # If no intent detected and user seems to be asking for route-related help on manageRoute
    if not intent and current_page == "manageRoute" and any(word in lowered for word in ["route", "create", "new"]):
        context = _get_page_context(current_page)
        state["intent"] = None
        state["response"] = (
            f"I can help you create routes on the {context['page_name']} page. "
            f"To create a new route, you can say something like 'Create a new route called Route-1 using Path-1'. "
            f"Or I can help you list routes for a specific path, create stops, or create paths. What would you like to do?"
        )
        return state

    # If no intent detected and user seems to be asking for trip/vehicle help on busDashboard
    if not intent and current_page == "busDashboard" and any(word in lowered for word in ["trip", "vehicle", "assign", "remove"]):
        context = _get_page_context(current_page)
        state["intent"] = None
        state["response"] = (
            f"I can help you manage trips and vehicles on the {context['page_name']}. "
            f"You can ask me to assign vehicles to trips, check trip status, remove vehicles, "
            f"or see how many vehicles are not assigned. What would you like to do?"
        )
        return state

    state["intent"] = intent
    state["entities"] = entities
    return state


def check_consequences(state: AgentState) -> AgentState:
    intent = state.get("intent")
    if not intent:
        return state

    if intent == "remove_vehicle":
        entities = state.get("entities", {})
        trip_id = entities.get("trip_id")
        if not trip_id:
            return state
        with get_session() as session:
            trip = session.get(models.Trip, trip_id)
        if trip and trip.booking_percentage > 0:
            note = (
                f"The {trip.display_name} trip is {trip.booking_percentage}% booked. Removing the vehicle "
                "will cancel existing bookings."
            )
            state["requires_confirmation"] = True
            state["consequence_note"] = note
            state["awaiting_confirmation"] = True
    return state


def route_after_intent(state: AgentState) -> str:
    if state.get("response") and state.get("intent") is None:
        return "finalize"
    intent = state.get("intent")
    if not intent:
        return "finalize"
    return "check_consequence"


def route_after_consequence(state: AgentState) -> str:
    if state.get("requires_confirmation") and not state.get("confirmation"):
        return "get_confirmation"
    return "execute_action"


def get_confirmation(state: AgentState) -> AgentState:
    current_page = state.get("current_page", "")
    context = _get_page_context(current_page)
    note = state.get("consequence_note") or "This action has consequences."
    
    # Add context-aware note about the current page
    page_note = f" (You're on the {context['page_name']}.)"
    state["response"] = f"{note}{page_note} Do you want to proceed?"
    return state


def _with_session(func):
    def wrapper(payload: dict[str, Any]) -> dict[str, Any]:
        with get_session() as session:
            return func(payload, session)

    return wrapper


@_with_session
def _count_unassigned(payload: dict[str, Any], session) -> dict[str, Any]:  # type: ignore[no-untyped-def]
    trips = session.query(models.Trip).all()
    unassigned = [trip.display_name for trip in trips if not trip.deployment or not trip.deployment.vehicle_id]
    return {
        "text": f"There are {len(unassigned)} trips without vehicles assigned.",
        "details": unassigned,
    }


@_with_session
def _trip_status(payload: dict[str, Any], session) -> dict[str, Any]:
    entities = payload.get("entities", {})
    trip_id = entities.get("trip_id")
    trip = session.get(models.Trip, trip_id)
    if not trip:
        return {"text": "I could not find that trip."}
    vehicle = trip.deployment.vehicle.license_plate if trip.deployment and trip.deployment.vehicle else "Not Assigned"
    return {
        "text": f"{trip.display_name} is {trip.booking_percentage}% booked and currently {trip.live_status}.",
        "vehicle": vehicle,
    }


@_with_session
def _list_path_stops(payload: dict[str, Any], session) -> dict[str, Any]:
    entities = payload.get("entities", {})
    path = session.get(models.Path, entities.get("path_id"))
    if not path:
        return {"text": "I need a path name to list stops."}
    stops = [session.get(models.Stop, int(stop_id)).name for stop_id in path.ordered_stop_ids.split(",")]
    return {"text": f"{path.name} includes: {', '.join(stops)}."}


@_with_session
def _list_routes_for_path(payload: dict[str, Any], session) -> dict[str, Any]:
    entities = payload.get("entities", {})
    path_id = entities.get("path_id")
    if not path_id:
        return {"text": "Please mention the path you are interested in."}
    routes = session.query(models.Route).filter_by(path_id=path_id).all()
    return {
        "text": f"Found {len(routes)} routes for that path.",
        "routes": [route.display_name for route in routes],
    }


@_with_session
def _assign_vehicle(payload: dict[str, Any], session) -> dict[str, Any]:
    entities = payload.get("entities", {})
    trip_id = entities.get("trip_id")
    vehicle_id = entities.get("vehicle_id") or 1
    driver_id = entities.get("driver_id") or 1
    if not trip_id:
        return {"text": "Please tell me which trip to assign."}
    try:
        deployment = crud.assign_vehicle(session, trip_id, vehicle_id, driver_id)
        vehicle = session.get(models.Vehicle, deployment.vehicle_id)
        driver = session.get(models.Driver, deployment.driver_id) if deployment.driver_id else None
        return {
            "text": f"Assigned {vehicle.license_plate if vehicle else 'a vehicle'} to the trip.",
            "vehicle": vehicle.license_plate if vehicle else None,
            "driver": driver.name if driver else None,
        }
    except ValueError as e:
        return {"text": str(e) if str(e) else "I could not find that trip."}


@_with_session
def _remove_vehicle(payload: dict[str, Any], session) -> dict[str, Any]:
    entities = payload.get("entities", {})
    trip_id = entities.get("trip_id")
    if not trip_id:
        return {"text": "Please specify which trip to update."}
    try:
        crud.remove_vehicle(session, trip_id)
        return {"text": "Vehicle removed from the trip."}
    except ValueError as e:
        return {"text": str(e) if str(e) else "No vehicle is currently assigned to this trip, so there's nothing to remove."}


@_with_session
def _create_stop(payload: dict[str, Any], session) -> dict[str, Any]:
    tokens = payload.get("message", "").split()
    name = payload.get("new_stop_name") or tokens[-1].capitalize()
    stop = models.Stop(name=name, latitude=12.9, longitude=77.5)
    session.add(stop)
    session.commit()
    return {"text": f"Created stop {name}."}


@_with_session
def _create_path(payload: dict[str, Any], session) -> dict[str, Any]:
    path_name = payload.get("new_path_name") or "NewPath"
    stop_ids = payload.get("stop_ids") or [1, 2]
    path = models.Path(name=path_name, ordered_stop_ids=",".join(map(str, stop_ids)))
    session.add(path)
    session.commit()
    return {"text": f"Created path {path_name}."}


@_with_session
def _create_route(payload: dict[str, Any], session) -> dict[str, Any]:
    route_name = payload.get("new_route_name") or "New Route"
    path_id = payload.get("entities", {}).get("path_id") or 1
    route = models.Route(
        path_id=path_id,
        display_name=route_name,
        shift_time="10:00",
        direction=models.Direction.LOGIN,
        start_point="Gavipuram",
        end_point="Temple",
        capacity=0,
        allowed_waitlist=0,
    )
    session.add(route)
    session.commit()
    return {"text": f"Route {route_name} created."}


@_with_session
def _list_trips_for_route(payload: dict[str, Any], session) -> dict[str, Any]:
    route_id = payload.get("entities", {}).get("route_id")
    if not route_id:
        return {"text": "Please mention the route."}
    trips = session.query(models.Trip).filter_by(route_id=route_id).all()
    return {"text": f"Trips: {', '.join(trip.display_name for trip in trips) or 'None'}"}


@_with_session
def _list_unassigned_trips(payload: dict[str, Any], session) -> dict[str, Any]:
    trips = session.query(models.Trip).all()
    unassigned = [trip.display_name for trip in trips if not trip.deployment or not trip.deployment.vehicle_id]
    return {"text": ", ".join(unassigned) or "All trips have vehicles."}


@_with_session
def _list_drivers(payload: dict[str, Any], session) -> dict[str, Any]:
    drivers = session.query(models.Driver).all()
    return {"text": ", ".join(driver.name for driver in drivers)}


actions: dict[str, Action] = {
    "count_unassigned_vehicles": Action("count_unassigned_vehicles", _count_unassigned, "Count unassigned vehicles"),
    "trip_status": Action("trip_status", _trip_status, "Get trip status"),
    "list_path_stops": Action("list_path_stops", _list_path_stops, "List stops in a path"),
    "list_routes_for_path": Action("list_routes_for_path", _list_routes_for_path, "List routes per path"),
    "assign_vehicle": Action("assign_vehicle", _assign_vehicle, "Assign vehicle"),
    "remove_vehicle": Action("remove_vehicle", _remove_vehicle, "Remove vehicle"),
    "create_stop": Action("create_stop", _create_stop, "Create stop"),
    "create_path": Action("create_path", _create_path, "Create path"),
    "create_route": Action("create_route", _create_route, "Create route"),
    "list_trips_for_route": Action("list_trips_for_route", _list_trips_for_route, "List trips of route"),
    "list_unassigned_trips": Action("list_unassigned_trips", _list_unassigned_trips, "List unassigned trips"),
    "list_drivers": Action("list_drivers", _list_drivers, "List drivers"),
}


def execute_action(state: AgentState) -> AgentState:
    intent = state.get("intent")
    if not intent:
        state["tool_result"] = {"text": "I am not sure how to help with that yet."}
        return state
    action = actions.get(intent)
    if not action:
        state["tool_result"] = {"text": "I don't have a tool wired up for that."}
        return state
    payload = {
        "message": state.get("message"),
        "entities": state.get("entities", {}),
        "current_page": state.get("current_page"),
    }
    result = action.handler(payload)
    state["tool_result"] = result
    return state


def finalize(state: AgentState) -> AgentState:
    current_page = state.get("current_page", "")
    context = _get_page_context(current_page)
    
    if state.get("response"):
        final_text = state["response"]
    else:
        tool_result = state.get("tool_result") or {}
        final_text = tool_result.get("text", "Done.")
        # Add context-aware note if on a specific page
        if current_page and final_text != "Done.":
            if current_page == "busDashboard" and any(word in final_text.lower() for word in ["trip", "vehicle", "assign", "remove"]):
                final_text = f"{final_text} (You're on the Bus Dashboard, where you manage daily trip operations.)"
            elif current_page == "manageRoute" and any(word in final_text.lower() for word in ["route", "path", "stop", "create"]):
                final_text = f"{final_text} (You're on the Manage Route page, where you manage static assets.)"

    # Context-aware suggested actions based on current page
    if current_page == "busDashboard":
        suggested = [
            "How many vehicles are not assigned?",
            "What's the status of the 'Bulk - 00:01' trip?",
            "Assign vehicle to a trip",
            "Remove vehicle from a trip",
        ]
    elif current_page == "manageRoute":
        suggested = [
            "List all stops for Path2",
            "Show me all routes that use Path1",
            "Create a new stop",
            "Create a new route",
        ]
    else:
        suggested = [
            "Show me vehicles not assigned",
            "List all stops for Path2",
            "Assign MH-12-3456 to Path Path - 00:02",
        ]
    
    state["response"] = final_text
    state["suggested_actions"] = suggested

    # Persist memory for confirmation flows
    session_id = state.get("session_id")
    memory = state.get("memory", {})
    if state.get("awaiting_confirmation"):
        memory.update(
            {
                "awaiting_confirmation": True,
                "pending_intent": state.get("intent"),
                "pending_entities": state.get("entities", {}),
            }
        )
    else:
        memory.update({"awaiting_confirmation": False, "pending_intent": None, "pending_entities": None})
    global_store.set(session_id, memory)

    return state


def build_graph():
    workflow = StateGraph(AgentState)
    workflow.add_node("detect_intent", detect_intent)
    workflow.add_node("check_consequence", check_consequences)
    workflow.add_node("get_confirmation", get_confirmation)
    workflow.add_node("execute_action", execute_action)
    workflow.add_node("finalize", finalize)

    workflow.set_entry_point("detect_intent")
    workflow.add_conditional_edges("detect_intent", route_after_intent, {"check_consequence": "check_consequence", "finalize": "finalize"})
    workflow.add_conditional_edges("check_consequence", route_after_consequence, {"get_confirmation": "get_confirmation", "execute_action": "execute_action"})
    workflow.add_edge("get_confirmation", "finalize")
    workflow.add_edge("execute_action", "finalize")
    workflow.add_edge("finalize", END)
    return workflow.compile()


def run_agent(message: str, current_page: str, session_id: str | None = None) -> dict[str, Any]:
    graph = build_graph()
    result = graph.invoke({"message": message, "current_page": current_page, "session_id": session_id})
    return {
        "response": result.get("response", ""),
        "suggested_actions": result.get("suggested_actions", []),
        "state": {
            "intent": result.get("intent"),
            "requires_confirmation": result.get("awaiting_confirmation", False),
            "consequence_note": result.get("consequence_note"),
        },
    }
