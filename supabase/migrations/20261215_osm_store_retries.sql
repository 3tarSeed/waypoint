-- Harris Teeter (missing from the Kroger collector) and Weis (no All the Places collector) come from OpenStreetMap.
-- Public Overpass servers are sometimes down; a failed run keeps the old list, so try weekly (Mondays).
select cron.schedule('waypoint-stores-harristeeter-osm', '40 10 * * 1', $$select private.call_loader('job=osm&brand=harristeeter&qid=Q5665067&min=150')$$);
select cron.schedule('waypoint-stores-weis-osm',         '50 10 * * 1', $$select private.call_loader('job=osm&brand=weis&brandname=Weis%20Markets&min=120')$$);
