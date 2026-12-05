-- Monthly refresh for grocery and drugstore chains. Fred Meyer, Fry's and Harris Teeter come from one Kroger
-- collector (match= picks the chain; skip= drops each store's own gas station, pharmacy and clinic entries).
select cron.schedule('waypoint-stores-fredmeyer',    '50 9 2 * *', $$select private.call_loader('job=stores&brand=fredmeyer&spider=kroger_us&match=Fred%20Meyer&min=5000&skip=fuel,pharmacy,clinic,doctors')$$);
select cron.schedule('waypoint-stores-frys',         '0 10 2 * *', $$select private.call_loader('job=stores&brand=frys&spider=kroger_us&match=Fry%27s%20Food%20Stores&min=5000&skip=fuel,pharmacy,clinic,doctors')$$);
select cron.schedule('waypoint-stores-harristeeter', '10 10 2 * *', $$select private.call_loader('job=stores&brand=harristeeter&spider=kroger_us&match=Harris%20Teeter&min=5000&skip=fuel,pharmacy,clinic,doctors')$$);
select cron.schedule('waypoint-stores-newseasons',   '20 10 2 * *', $$select private.call_loader('job=stores&brand=newseasons&spider=new_seasons_market_us&min=15')$$);
select cron.schedule('waypoint-stores-walgreens',    '30 10 2 * *', $$select private.call_loader('job=stores&brand=walgreens&spider=walgreens&match=Walgreens&min=5500')$$);
