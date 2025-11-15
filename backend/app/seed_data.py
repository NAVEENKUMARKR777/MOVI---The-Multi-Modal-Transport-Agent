from __future__ import annotations

from sqlalchemy.orm import Session

from .database import engine, get_session
from . import models


STOP_DATA = [
    ("Gavipuram", 12.9425, 77.5663),
    ("Peenya", 13.0117, 77.5520),
    ("Temple", 12.9716, 77.5946),
    ("BTM", 12.9165, 77.6101),
    ("NoShow", 12.9500, 77.6300),
]

PATH_DATA = [
    ("Path1", [1, 3, 5]),
    ("Path2", [1, 2]),
    ("Bulk", [1, 2, 3]),
    ("Geoone", [1, 2, 3, 4]),
]

ROUTE_DATA = [
    (76918, "Path2 - 19:45", "19:45", "LOGIN", "Gavipuram", "peenya", "active", 0, 0, 2),
    (76919, "Path2 - 23:00", "23:00", "LOGIN", "Gavipuram", "peenya", "active", 0, 0, 2),
    (76917, "Path2 - 20:00", "20:00", "LOGIN", "Gavipuram", "peenya", "active", 0, 0, 2),
    (76920, "Path2 - 19:00 (KS)", "19:00", "LOGIN", "Gavipuram", "peenya", "active", 0, 0, 2),
    (76914, "Path1 - 21:00", "21:00", "LOGIN", "Gavipuram", "Temple", "active", 0, 0, 1),
    (76913, "Path1 - 20:00", "20:00", "LOGIN", "Gavipuram", "Temple", "active", 0, 0, 1),
    (76916, "Path1 - 23:00", "23:00", "LOGIN", "Gavipuram", "Temple", "active", 0, 0, 1),
    (76915, "Path1 - 22:00", "22:00", "LOGIN", "Gavipuram", "Temple", "active", 0, 0, 1),
    (76234, "paradise - 05:00", "05:00", "LOGIN", "BTM", "NoShow", "active", 6, 0, 4),
    (76912, "Dice", "18:00", "LOGIN", "BTM", "NoShow", "active", 6, 0, 4),
    # Deactivated routes
    (76911, "Path1 - 19:00", "19:00", "LOGIN", "Gavipuram", "Temple", "deactivated", 0, 0, 1),
    (76910, "Path2 - 18:00", "18:00", "LOGIN", "Gavipuram", "peenya", "deactivated", 0, 0, 2),
    (76909, "Old Route - 17:00", "17:00", "LOGIN", "BTM", "Temple", "deactivated", 4, 0, 3),
]

TRIP_DATA = [
    (1, 76918, "Bulk - 00:01", 0, "00:01 IN", "IN"),
    (2, 76919, "Path Path - 00:02", 0, "00:02 IN", "IN"),
    (3, 76917, "Path Path - 00:10", 0, "00:10 IN (bn)", "IN"),
    (4, 76914, "Geoone - 00:59", 0, "00:59 OUT", "OUT"),
    (5, 76915, "AVX - 05:15", 0, "05:15 IN", "IN"),
    (6, 76234, "NoShow - BTS - 13:00", 50, "13:00 OUT", "OUT"),
]

VEHICLE_DATA = [
    (1, "KA-01-1001", "Bus", 40, "available"),
    (2, "KA-02-2002", "Bus", 35, "maintenance"),
    (3, "MH-12-3456", "Van", 12, "available"),
]

DRIVER_DATA = [
    (1, "Amit", "+91-900000001"),
    (2, "Sahana", "+91-900000002"),
    (3, "Ravi", "+91-900000003"),
]

DEPLOYMENT_DATA = [
    (1, 1, 1, 1),
    (2, 2, None, None),
    (3, 3, None, None),
    (4, 4, None, None),
    (5, 5, None, None),
    (6, 6, 3, 2),
]


def seed():
    models.Base.metadata.drop_all(bind=engine)
    models.Base.metadata.create_all(bind=engine)

    with get_session() as session:
        for name, lat, lng in STOP_DATA:
            session.add(models.Stop(name=name, latitude=lat, longitude=lng))
        session.flush()

        for name, stop_ids in PATH_DATA:
            stop_str = ",".join(map(str, stop_ids))
            session.add(models.Path(name=name, ordered_stop_ids=stop_str))
        session.flush()

        for route_id, display_name, shift_time, direction, start, end, status, cap, waitlist, path_index in ROUTE_DATA:
            path = session.get(models.Path, path_index)
            session.add(
                models.Route(
                    id=route_id,
                    path_id=path.id if path else 1,
                    display_name=display_name,
                    shift_time=shift_time,
                    direction=models.Direction(direction),
                    start_point=start,
                    end_point=end,
                    status=status,
                    capacity=cap,
                    allowed_waitlist=waitlist,
                )
            )

        for trip_id, route_id, display_name, booking, status, direction in TRIP_DATA:
            session.add(
                models.Trip(
                    id=trip_id,
                    route_id=route_id,
                    display_name=display_name,
                    booking_percentage=booking,
                    live_status=status,
                    direction=direction,
                )
            )

        for vehicle_id, plate, vtype, capacity, status in VEHICLE_DATA:
            session.add(
                models.Vehicle(
                    id=vehicle_id,
                    license_plate=plate,
                    type=vtype,
                    capacity=capacity,
                    status=status,
                )
            )

        for driver_id, name, phone in DRIVER_DATA:
            session.add(models.Driver(id=driver_id, name=name, phone_number=phone))

        for dep_id, trip_id, vehicle_id, driver_id in DEPLOYMENT_DATA:
            session.add(
                models.Deployment(
                    id=dep_id,
                    trip_id=trip_id,
                    vehicle_id=vehicle_id,
                    driver_id=driver_id,
                )
            )

        session.commit()


if __name__ == "__main__":
    seed()
