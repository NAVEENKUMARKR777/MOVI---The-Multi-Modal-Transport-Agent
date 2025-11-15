from __future__ import annotations

from sqlalchemy.orm import Session
from sqlalchemy import select
from typing import Iterable

from . import models


def get_all(session: Session, model: type[models.Base]):
    return session.execute(select(model)).scalars().all()


def get_trips_with_details(session: Session):
    trips = session.execute(select(models.Trip)).scalars().all()
    details = []
    for trip in trips:
        route = session.get(models.Route, trip.route_id)
        deployment = trip.deployment
        vehicle = deployment.vehicle if deployment else None
        driver = deployment.driver if deployment else None
        details.append((trip, route, deployment, vehicle, driver))
    return details


def assign_vehicle(session: Session, trip_id: int, vehicle_id: int, driver_id: int | None = None):
    trip = session.get(models.Trip, trip_id)
    if not trip:
        raise ValueError("Trip not found")
    deployment = trip.deployment
    if not deployment:
        deployment = models.Deployment(trip_id=trip_id)
        session.add(deployment)
    deployment.vehicle_id = vehicle_id
    deployment.driver_id = driver_id
    session.commit()
    session.refresh(deployment)
    return deployment


def remove_vehicle(session: Session, trip_id: int):
    trip = session.get(models.Trip, trip_id)
    if not trip or not trip.deployment:
        raise ValueError("No deployment exists for trip")
    session.delete(trip.deployment)
    session.commit()
