from __future__ import annotations

from pydantic import BaseModel
from typing import List, Optional


class StopSchema(BaseModel):
    id: int
    name: str
    latitude: float
    longitude: float

    class Config:
        from_attributes = True


class PathSchema(BaseModel):
    id: int
    name: str
    ordered_stop_ids: list[int]

    class Config:
        from_attributes = True


class RouteSchema(BaseModel):
    id: int
    path_id: int
    display_name: str
    shift_time: str
    direction: str
    start_point: str
    end_point: str
    status: str
    capacity: int
    allowed_waitlist: int

    class Config:
        from_attributes = True


class TripSchema(BaseModel):
    id: int
    route_id: int
    display_name: str
    booking_percentage: int
    live_status: str
    direction: str

    class Config:
        from_attributes = True


class VehicleSchema(BaseModel):
    id: int
    license_plate: str
    type: str
    capacity: int
    status: str

    class Config:
        from_attributes = True


class DriverSchema(BaseModel):
    id: int
    name: str
    phone_number: str

    class Config:
        from_attributes = True


class DeploymentSchema(BaseModel):
    id: int
    trip_id: int
    vehicle_id: Optional[int]
    driver_id: Optional[int]

    class Config:
        from_attributes = True


class TripDetailSchema(BaseModel):
    trip: TripSchema
    route: RouteSchema
    deployment: Optional[DeploymentSchema]
    vehicle: Optional[VehicleSchema]
    driver: Optional[DriverSchema]


class AgentRequest(BaseModel):
    message: str
    current_page: str
    session_id: str | None = None


class AgentResponse(BaseModel):
    response: str
    suggested_actions: list[str]
    state: dict
