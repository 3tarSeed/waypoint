-- OpenStreetMap mappers tag Weis stores brand=Weis ("Weis Markets" matched only 2).
select cron.schedule('waypoint-stores-weis-osm', '50 10 * * 1', $$select private.call_loader('job=osm&brand=weis&brandname=Weis&min=120')$$);
