-- PulsePitch demo data. Re-runnable: dates are relative to the day it runs.
-- Run: psql -h localhost -U postgres -d PulsePitch -v ON_ERROR_STOP=1 -f Data/demo-seed.sql
-- All demo accounts use the same password as the admin account (alex.carter@pulsepitch.test).

BEGIN;

CREATE TEMP TABLE demo_people (email text PRIMARY KEY, first_name text, last_name text, app_role text, eagles_role text, eagles_status text) ON COMMIT DROP;
INSERT INTO demo_people VALUES
  ('daniel.ortiz@pulsepitch.test', 'Daniel', 'Ortiz',   'Coach',  'Coach',  NULL),
  ('sarah.kim@pulsepitch.test',    'Sarah',  'Kim',     'Coach',  'Coach',  NULL),
  ('marcus.reid@pulsepitch.test',  'Marcus', 'Reid',    'Player', 'Player', NULL),
  ('tyler.brooks@pulsepitch.test', 'Tyler',  'Brooks',  'Player', 'Player', NULL),
  ('jordan.hayes@pulsepitch.test', 'Jordan', 'Hayes',   'Player', 'Player', NULL),
  ('luis.moreno@pulsepitch.test',  'Luis',   'Moreno',  'Player', 'Player', NULL),
  ('ethan.clarke@pulsepitch.test', 'Ethan',  'Clarke',  'Player', 'Player', NULL),
  ('noah.bennett@pulsepitch.test', 'Noah',   'Bennett', 'Player', 'Player', NULL),
  ('caleb.foster@pulsepitch.test', 'Caleb',  'Foster',  'Player', 'Player', NULL),
  ('isaiah.grant@pulsepitch.test', 'Isaiah', 'Grant',   'Player', 'Player', NULL),
  ('kofi.mensah@pulsepitch.test',  'Kofi',   'Mensah',  'Player', 'Player', 'pending'),
  ('ryan.walsh@pulsepitch.test',   'Ryan',   'Walsh',   'Player', 'Player', 'pending');

INSERT INTO "AspNetUsers" ("Id", "UserName", "NormalizedUserName", "Email", "NormalizedEmail", "EmailConfirmed",
                           "PasswordHash", "SecurityStamp", "ConcurrencyStamp", "PhoneNumberConfirmed",
                           "TwoFactorEnabled", "LockoutEnabled", "AccessFailedCount")
SELECT gen_random_uuid()::text, d.first_name || d.last_name, upper(d.first_name || d.last_name), d.email, upper(d.email), true,
       (SELECT "PasswordHash" FROM "AspNetUsers" WHERE "Id" = 'dbc40bc6-0829-4ac5-a3ed-180f5e916a5f'),
       gen_random_uuid()::text, gen_random_uuid()::text, false, false, false, 0
FROM demo_people d
WHERE NOT EXISTS (SELECT 1 FROM "AspNetUsers" u WHERE u."Email" = d.email);

INSERT INTO "UserProfiles" ("FirstName", "LastName", "UserName", "Email", "CreateDateTime", "ImageLocation", "IdentityUserId")
SELECT d.first_name, d.last_name, u."UserName", d.email, LOCALTIMESTAMP - interval '120 days',
       'https://robohash.org/' || lower(d.first_name || d.last_name) || '.png?size=150x150&set=set1', u."Id"
FROM demo_people d
JOIN "AspNetUsers" u ON u."Email" = d.email
WHERE NOT EXISTS (SELECT 1 FROM "UserProfiles" p WHERE p."IdentityUserId" = u."Id");

INSERT INTO "AspNetUserRoles" ("UserId", "RoleId")
SELECT u."Id", r."Id"
FROM demo_people d
JOIN "AspNetUsers" u ON u."Email" = d.email
JOIN "AspNetRoles" r ON r."Name" = d.app_role
ON CONFLICT DO NOTHING;

CREATE TEMP TABLE demo_pid ON COMMIT DROP AS
SELECT d.*, p."Id" AS pid
FROM demo_people d
JOIN "AspNetUsers" u ON u."Email" = d.email
JOIN "UserProfiles" p ON p."IdentityUserId" = u."Id";

CREATE TEMP TABLE existing_squad ON COMMIT DROP AS
SELECT p."Id" AS pid, u."Id" AS identity_id
FROM "UserProfiles" p
JOIN "AspNetUsers" u ON u."Id" = p."IdentityUserId"
WHERE u."Email" IN ('alice@johnson.com', 'bob@williams.com', 'Eve@Davis.com', 'david@brown.com', 'olivia@taylor.com',
                    'james@wilson.com', 'sophia@moore.com', 'william@anderson.com', 'mia@thomas.com');

INSERT INTO "AspNetUserRoles" ("UserId", "RoleId")
SELECT s.identity_id, r."Id" FROM existing_squad s JOIN "AspNetRoles" r ON r."Name" = 'Player'
ON CONFLICT DO NOTHING;

UPDATE "AspNetUsers"
SET "Email" = 'alex.carter@pulsepitch.test', "NormalizedEmail" = 'ALEX.CARTER@PULSEPITCH.TEST',
    "UserName" = 'AlexCarter', "NormalizedUserName" = 'ALEXCARTER'
WHERE "Id" = 'dbc40bc6-0829-4ac5-a3ed-180f5e916a5f';

UPDATE "UserProfiles"
SET "FirstName" = 'Alex', "LastName" = 'Carter', "Email" = 'alex.carter@pulsepitch.test', "UserName" = 'AlexCarter'
WHERE "IdentityUserId" = 'dbc40bc6-0829-4ac5-a3ed-180f5e916a5f';

UPDATE "Teams" SET "Name" = 'Nashville Eagles',   "IsPublic" = true, "RequiresApproval" = true  WHERE "Id" = 1;
UPDATE "Teams" SET "Name" = 'Memphis Falcons',    "IsPublic" = true, "RequiresApproval" = false WHERE "Id" = 2;
UPDATE "Teams" SET "Name" = 'Knoxville Wolves',   "IsPublic" = true, "RequiresApproval" = true  WHERE "Id" = 3;
UPDATE "Teams" SET "Name" = 'Chattanooga Sharks', "IsPublic" = true, "RequiresApproval" = false WHERE "Id" = 4;
UPDATE "Teams" SET "Name" = 'Franklin Titans',    "IsPublic" = true, "RequiresApproval" = true  WHERE "Id" = 5;
UPDATE "Teams" SET "IsPublic" = false WHERE "Id" IN (11, 12, 13, 14);

DELETE FROM "PlayerTeams" WHERE "TeamId" = 1;
INSERT INTO "PlayerTeams" ("PlayerId", "TeamId", "Role", "Status", "RequestedAt")
SELECT p."Id", 1, 'Manager', NULL, NULL
FROM "UserProfiles" p JOIN "AspNetUsers" u ON u."Id" = p."IdentityUserId" WHERE u."Id" = 'dbc40bc6-0829-4ac5-a3ed-180f5e916a5f'
UNION ALL
SELECT pid, 1, eagles_role, eagles_status,
       CASE WHEN eagles_status = 'pending' THEN LOCALTIMESTAMP - interval '1 day' * (1 + length(last_name) % 3) END
FROM demo_pid
UNION ALL
SELECT pid, 1, 'Player', NULL, NULL FROM existing_squad;

DELETE FROM "TeamEvents" WHERE "TeamId" BETWEEN 1 AND 10;
DELETE FROM "TeamGames" WHERE "HomeTeamId" BETWEEN 1 AND 10 OR "AwayTeamId" BETWEEN 1 AND 10;
DELETE FROM "MatchRequest" WHERE "HomeTeamId" BETWEEN 1 AND 10 OR "AwayTeamId" BETWEEN 1 AND 10;

CREATE TEMP TABLE demo_days ON COMMIT DROP AS
SELECT d::date AS day
FROM generate_series(CURRENT_DATE - 60, CURRENT_DATE + 45, interval '1 day') AS d
WHERE NOT (to_char(d, 'MM-DD') >= '12-23' OR to_char(d, 'MM-DD') <= '01-01');

CREATE TEMP TABLE upcoming_games ON COMMIT DROP AS
SELECT day, row_number() OVER (ORDER BY day) AS n
FROM demo_days WHERE extract(isodow FROM day) = 6 AND day > CURRENT_DATE
ORDER BY day LIMIT 4;

CREATE TEMP TABLE past_games ON COMMIT DROP AS
SELECT day, row_number() OVER (ORDER BY day DESC) AS n
FROM demo_days WHERE extract(isodow FROM day) = 6 AND day < CURRENT_DATE
ORDER BY day DESC LIMIT 6;

CREATE TEMP TABLE opponents (n int PRIMARY KEY, team_id int, eagles_home boolean, eagles_goals int, opponent_goals int) ON COMMIT DROP;
INSERT INTO opponents VALUES
  (1, 2, true,  2, 1),
  (2, 3, false, 1, 1),
  (3, 4, true,  3, 0),
  (4, 5, false, 0, 2),
  (5, 2, false, 2, 2),
  (6, 3, true,  1, 0);

INSERT INTO "TeamGames" ("OnCalendar", "Start", "End", "HomeTeamId", "AwayTeamId", "Result")
SELECT true, g.day + time '19:00', g.day + time '21:00',
       CASE WHEN o.eagles_home THEN 1 ELSE o.team_id END,
       CASE WHEN o.eagles_home THEN o.team_id ELSE 1 END,
       'TBD'
FROM upcoming_games g JOIN opponents o ON o.n = g.n
UNION ALL
SELECT true, g.day + time '19:00', g.day + time '21:00',
       CASE WHEN o.eagles_home THEN 1 ELSE o.team_id END,
       CASE WHEN o.eagles_home THEN o.team_id ELSE 1 END,
       CASE WHEN o.eagles_home THEN o.eagles_goals || '-' || o.opponent_goals
            ELSE o.opponent_goals || '-' || o.eagles_goals END
FROM past_games g JOIN opponents o ON o.n = g.n;

CREATE TEMP TABLE training_focus (week_no int PRIMARY KEY, tuesday text, thursday text) ON COMMIT DROP;
INSERT INTO training_focus VALUES
  (0, 'Training: Build-up under pressure',   'Training: Set pieces & corners'),
  (1, 'Training: High press triggers',       'Training: Finishing & final third'),
  (2, 'Training: Defending the half-spaces', 'Training: Transition & counter-press'),
  (3, 'Training: Possession rondos',         'Training: Match prep & shape walkthrough'),
  (4, 'Training: Build-up under pressure',   'Training: Set pieces & corners'),
  (5, 'Training: High press triggers',       'Training: Finishing & final third');

INSERT INTO "TeamEvents" ("Title", "Description", "Start", "End", "TeamId", "EventId")
SELECT CASE extract(isodow FROM d.day) WHEN 2 THEN f.tuesday ELSE f.thursday END,
       'Full squad. Arrive 20 minutes early for activation. Bring both kits.',
       d.day + time '18:00', d.day + time '19:30', 1, 1
FROM demo_days d
JOIN training_focus f ON f.week_no = ((d.day - date_trunc('week', CURRENT_DATE)::date) / 7)
WHERE d.day >= date_trunc('week', CURRENT_DATE)::date AND d.day <= CURRENT_DATE + 35
  AND extract(isodow FROM d.day) IN (2, 4)
UNION ALL
SELECT 'Film: ' || t."Name" || ' scouting', 'Opponent analysis: pressing shape, set-piece routines, key players.',
       (g.day - 1) + time '17:00', (g.day - 1) + time '18:00', 1, 2
FROM upcoming_games g JOIN opponents o ON o.n = g.n JOIN "Teams" t ON t."Id" = o.team_id
UNION ALL
SELECT 'Team meeting: week plan', 'Review of the weekend result, fitness check-in, and plan for the week.',
       d.day + time '16:30', d.day + time '17:15', 1, 3
FROM demo_days d
WHERE extract(isodow FROM d.day) = 1 AND d.day >= date_trunc('week', CURRENT_DATE)::date AND d.day <= CURRENT_DATE + 35;

UPDATE "Formations" SET "Name" = '4-3-3 Base',          "Description" = 'Default shape. Single pivot, full-backs push on in possession.' WHERE "Id" = 1  AND "TeamId" = 1;
UPDATE "Formations" SET "Name" = '4-4-2 Compact Block', "Description" = 'Out of possession: two banks of four, stay narrow, force play wide.' WHERE "Id" = 9  AND "TeamId" = 1;
UPDATE "Formations" SET "Name" = '4-4-2 Direct Play',   "Description" = 'Early balls into the front two, wide midfielders attack second balls.' WHERE "Id" = 10 AND "TeamId" = 1;
UPDATE "Formations" SET "Name" = '4-3-3 High Press',    "Description" = 'Front three press the centre-backs, 8s jump onto the pivots.' WHERE "Id" = 11 AND "TeamId" = 1;

CREATE TEMP TABLE starting_xi (position_id int PRIMARY KEY, surname text) ON COMMIT DROP;
INSERT INTO starting_xi VALUES
  (1, 'Foster'), (2, 'Brooks'), (3, 'Hayes'), (4, 'Moreno'), (5, 'Bennett'), (6, 'Clarke'),
  (7, 'Grant'), (8, 'Williams'), (9, 'Reid'), (10, 'Anderson'), (11, 'Wilson');

UPDATE "PlayersInFormation" pif SET "Name" = s.surname
FROM starting_xi s, "Formations" f
WHERE pif."PositionId" = s.position_id AND pif."FormationId" = f."Id" AND f."TeamId" = 1;

DELETE FROM "ChatRoom" WHERE "Id" IN (1, 2, 3) OR "Id" BETWEEN 101 AND 199;

CREATE TEMP TABLE demo_rooms (room_id int, user_one int, user_two int) ON COMMIT DROP;
INSERT INTO demo_rooms
SELECT 101, a."Id", (SELECT pid FROM demo_pid WHERE last_name = 'Reid')  FROM "UserProfiles" a JOIN "AspNetUsers" u ON u."Id" = a."IdentityUserId" WHERE u."Id" = 'dbc40bc6-0829-4ac5-a3ed-180f5e916a5f'
UNION ALL
SELECT 102, a."Id", (SELECT pid FROM demo_pid WHERE last_name = 'Ortiz') FROM "UserProfiles" a JOIN "AspNetUsers" u ON u."Id" = a."IdentityUserId" WHERE u."Id" = 'dbc40bc6-0829-4ac5-a3ed-180f5e916a5f'
UNION ALL
SELECT 103, a."Id", (SELECT pid FROM demo_pid WHERE last_name = 'Kim')   FROM "UserProfiles" a JOIN "AspNetUsers" u ON u."Id" = a."IdentityUserId" WHERE u."Id" = 'dbc40bc6-0829-4ac5-a3ed-180f5e916a5f'
UNION ALL
SELECT 104, (SELECT pid FROM demo_pid WHERE last_name = 'Ortiz'), (SELECT pid FROM demo_pid WHERE last_name = 'Reid');

INSERT INTO "ChatRoom" ("Id", "UserOneId", "UserTwoId") SELECT room_id, user_one, user_two FROM demo_rooms;
SELECT setval(pg_get_serial_sequence('"ChatRoom"', 'Id'), (SELECT max("Id") FROM "ChatRoom"));

CREATE TEMP TABLE demo_messages (room_id int, from_first boolean, minutes_ago int, content text) ON COMMIT DROP;
INSERT INTO demo_messages VALUES
  (101, false, 2900, 'Hey Coach, my hamstring felt tight after Thursday. Should I do the recovery group Tuesday?'),
  (101, true,  2880, 'Yes, recovery group Tuesday. Get the physio to look at it before the session.'),
  (101, false, 1400, 'Physio says it''s just tightness. Cleared for full training Thursday.'),
  (101, true,  1390, 'Great news. Watch the film session Friday, you''re starting on the right this weekend.'),
  (101, false, 180,  'Will do. Can I get the clips of their left back before Friday?'),
  (102, false, 1500, 'Pressing numbers from Saturday: 11 ball recoveries in the final third. Best of the season.'),
  (102, true,  1480, 'Love it. Let''s stick with the 4-3-3 High Press this weekend.'),
  (102, false, 1470, 'Agreed. I updated the shape on the tactical pitch, take a look when you can.'),
  (103, false, 300,  'Set-piece plan is ready for Thursday: three new corner routines and a near-post free kick.'),
  (103, true,  240,  'Send them over and I''ll add them to the walkthrough planner.'),
  (104, true,  600,  'Extra finishing work 30 minutes before Thursday''s session?'),
  (104, false, 590,  'I''ll be there.');

INSERT INTO "Messages" ("ChatRoomId", "SenderId", "ReceiverId", "Content", "SentAt")
SELECT m.room_id,
       CASE WHEN m.from_first THEN r.user_one ELSE r.user_two END,
       CASE WHEN m.from_first THEN r.user_two ELSE r.user_one END,
       m.content,
       LOCALTIMESTAMP(0) - interval '1 minute' * m.minutes_ago
FROM demo_messages m JOIN demo_rooms r ON r.room_id = m.room_id;

COMMIT;
