from __future__ import annotations

from sqlalchemy import Column, ForeignKey, Integer, String, Float, Enum
from sqlalchemy.orm import declarative_base, relationship
import enum

Base = declarative_base()


class Direction(enum.Enum):
    LOGIN = "LOGIN"
    LOGOUT = "LOGOUT"


class Stop(Base):
    __tablename__ = "stops"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False, unique=True)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)


class Path(Base):
    __tablename__ = "paths"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False, unique=True)
    ordered_stop_ids = Column(String, nullable=False)  # comma separated for simplicity

    routes = relationship("Route", back_populates="path")


class Route(Base):
    __tablename__ = "routes"

    id = Column(Integer, primary_key=True, index=True)
    path_id = Column(Integer, ForeignKey("paths.id"), nullable=False)
    display_name = Column(String, nullable=False)
    shift_time = Column(String, nullable=False)
    direction = Column(Enum(Direction), default=Direction.LOGIN)
    start_point = Column(String, nullable=False)
    end_point = Column(String, nullable=False)
    status = Column(String, default="active")
    capacity = Column(Integer, default=0)
    allowed_waitlist = Column(Integer, default=0)

    path = relationship("Path", back_populates="routes")
    trips = relationship("Trip", back_populates="route")


class Vehicle(Base):
    __tablename__ = "vehicles"

    id = Column(Integer, primary_key=True, index=True)
    license_plate = Column(String, nullable=False, unique=True)
    type = Column(String, default="Bus")
    capacity = Column(Integer, default=0)
    status = Column(String, default="available")

    deployments = relationship("Deployment", back_populates="vehicle")


class Driver(Base):
    __tablename__ = "drivers"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    phone_number = Column(String, nullable=False)

    deployments = relationship("Deployment", back_populates="driver")


class Trip(Base):
    __tablename__ = "trips"

    id = Column(Integer, primary_key=True, index=True)
    route_id = Column(Integer, ForeignKey("routes.id"), nullable=False)
    display_name = Column(String, nullable=False)
    booking_percentage = Column(Integer, default=0)
    live_status = Column(String, nullable=False)
    direction = Column(String, default="IN")

    route = relationship("Route", back_populates="trips")
    deployment = relationship("Deployment", back_populates="trip", uselist=False)


class Deployment(Base):
    __tablename__ = "deployments"

    id = Column(Integer, primary_key=True, index=True)
    trip_id = Column(Integer, ForeignKey("trips.id"), nullable=False)
    vehicle_id = Column(Integer, ForeignKey("vehicles.id"), nullable=True)
    driver_id = Column(Integer, ForeignKey("drivers.id"), nullable=True)

    trip = relationship("Trip", back_populates="deployment")
    vehicle = relationship("Vehicle", back_populates="deployments")
    driver = relationship("Driver", back_populates="deployments")
