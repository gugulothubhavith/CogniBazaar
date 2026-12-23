@echo off
setlocal EnableDelayedExpansion
REM ===========================================================================
REM  CogniBazaar - development stack control script
REM ===========================================================================
REM
REM  Double-click for a numbered menu, or pass a command:
REM      cognibazaar start | stop | restart | status | ...
REM  Run "cognibazaar help" for the full list.
REM
REM  The apps run as plain Node processes on the host - they gain nothing from a
REM  container in development and lose fast reload and native file watching.
REM  Docker's job here is only the stateful infrastructure, which matches
REM  docker-compose.yml.
REM ===========================================================================

cd /d "%~dp0"

REM -- Ports. Keep these in step with .env and the dev scripts. ---------------
set "WEB_PORT=3000"
set "API_PORT=4000"
set "ADMIN_PORT=4200"
set "PG_PORT=5433"
set "REDIS_PORT=6380"
set "MINIO_PORT=9000"
set "MINIO_CONSOLE_PORT=9001"

REM -- Data services actually declared in docker-compose.yml without a profile.
REM  This is what `start` brings up. `stop` deliberately casts a wider net - see
REM  :docker_stop_all for why a service list is the wrong thing to stop on.
set "DATA_SERVICES=postgres redis minio"

REM  The `name:` field at the top of docker-compose.yml. Compose stamps it onto
REM  every container it creates as the com.docker.compose.project label, and
REM  querying that label is the only reliable way to find all of them - a
REM  service list silently skips the profile-gated ones.
set "PROJECT=cognibazaar"

REM  Ceiling on the health wait. `--wait` with no `--wait-timeout` blocks
REM  forever on a container that never passes its healthcheck, so a single bad
REM  container hung `start` with no output and no way out but Ctrl+C.
set "WAIT_TIMEOUT=120"

REM  Grace period for a container to exit on its own before it is killed.
set "STOP_TIMEOUT=20"

REM  How many times to re-probe the Docker engine before giving up on it.
set "ENGINE_RETRIES=45"

call :detect_lan_ip

REM  Double-clicked from Explorer there is no argument, and silently starting
REM  the whole stack is the wrong default for that: the window is the only
REM  interface the person has. No argument opens the menu; a named command still
REM  runs straight through, so scripting it stays possible.
set "CMD=%~1"
if "%CMD%"=="" goto :menu

REM  -- Lifecycle --
if /i "%CMD%"=="start"    goto :cmd_start
if /i "%CMD%"=="stop"     goto :cmd_stop
if /i "%CMD%"=="down"     goto :cmd_down
if /i "%CMD%"=="restart"  goto :cmd_restart
if /i "%CMD%"=="status"   goto :cmd_status

REM  -- One service at a time, for when only one needs a restart --
if /i "%CMD%"=="api"      goto :cmd_api
if /i "%CMD%"=="web"      goto :cmd_web
if /i "%CMD%"=="admin"    goto :cmd_admin

REM  -- Data services --
if /i "%CMD%"=="data"     goto :cmd_data
if /i "%CMD%"=="db"       goto :cmd_data
if /i "%CMD%"=="seed"     goto :cmd_seed
if /i "%CMD%"=="db-reset" goto :cmd_db_reset

REM  -- Build / verify / maintain --
if /i "%CMD%"=="build"    goto :cmd_build
if /i "%CMD%"=="test"     goto :cmd_test
if /i "%CMD%"=="install"  goto :cmd_install
if /i "%CMD%"=="clean"    goto :cmd_clean
if /i "%CMD%"=="doctor"   goto :cmd_doctor

REM  -- Info --
if /i "%CMD%"=="logs"     goto :cmd_logs
if /i "%CMD%"=="open"     goto :cmd_open
if /i "%CMD%"=="urls"     goto :cmd_urls
if /i "%CMD%"=="help"     goto :cmd_help
if /i "%CMD%"=="/?"       goto :cmd_help
if /i "%CMD%"=="-h"       goto :cmd_help
if /i "%CMD%"=="--help"   goto :cmd_help

echo [ERROR] Unknown command "%CMD%".
echo.
goto :cmd_help


REM ===========================================================================
REM  INTERACTIVE MENU
REM ===========================================================================
REM  Redraws after every action so the port status at the top is always current
REM  rather than whatever it was when the window opened.

:menu
cls
echo.
echo  ===========================================================================
echo    CogniBazaar - development stack
echo  ===========================================================================
call :port_status %WEB_PORT%   "   Storefront"
call :port_status %API_PORT%   "   API       "
call :port_status %ADMIN_PORT% "   Admin     "
call :data_status
echo  ---------------------------------------------------------------------------
echo.
echo    LIFECYCLE                        DATA
echo     1  Start everything              8  Start data services only
echo     2  Stop everything               9  Seed the database
echo     3  Restart everything           10  Reset the database  ^(destructive^)
echo     4  Status                       19  Remove containers ^(keeps data^)
echo.
echo    SINGLE SERVICE                   BUILD ^& VERIFY
echo     5  Restart API                  11  Production build
echo     6  Restart storefront           12  Run all tests
echo     7  Restart admin                13  Install dependencies
echo                                     14  Clean build caches
echo                                     15  Doctor ^(environment check^)
echo.
echo    INFO
echo    16  Follow data logs  ^(Ctrl+C to stop^)
echo    17  Open browser tabs
echo    18  Show URLs
echo.
echo     0  Exit
echo.
set "CHOICE="
set /p "CHOICE=   Choose a number: "

set "TARGET="
if "!CHOICE!"=="0"  goto :menu_exit
if "!CHOICE!"=="1"  set "TARGET=cmd_start"
if "!CHOICE!"=="2"  set "TARGET=cmd_stop"
if "!CHOICE!"=="3"  set "TARGET=cmd_restart"
if "!CHOICE!"=="4"  set "TARGET=cmd_status"
if "!CHOICE!"=="5"  set "TARGET=cmd_api"
if "!CHOICE!"=="6"  set "TARGET=cmd_web"
if "!CHOICE!"=="7"  set "TARGET=cmd_admin"
if "!CHOICE!"=="8"  set "TARGET=cmd_data"
if "!CHOICE!"=="9"  set "TARGET=cmd_seed"
if "!CHOICE!"=="10" set "TARGET=cmd_db_reset"
if "!CHOICE!"=="11" set "TARGET=cmd_build"
if "!CHOICE!"=="12" set "TARGET=cmd_test"
if "!CHOICE!"=="13" set "TARGET=cmd_install"
if "!CHOICE!"=="14" set "TARGET=cmd_clean"
if "!CHOICE!"=="15" set "TARGET=cmd_doctor"
if "!CHOICE!"=="16" set "TARGET=cmd_logs"
if "!CHOICE!"=="17" set "TARGET=cmd_open"
if "!CHOICE!"=="18" set "TARGET=cmd_urls"
if "!CHOICE!"=="19" set "TARGET=cmd_down"

if not defined TARGET (
    echo.
    echo    "!CHOICE!" is not on the menu.
    call :sleep 2
    goto :menu
)

REM  `call` rather than `goto`: every :cmd_ block ends in `goto :eof`, so a jump
REM  would end the script and close the window instead of coming back here.
call :!TARGET!
echo.
echo  ---------------------------------------------------------------------------
REM  `set /p` rather than `pause`: pause reads a keypress straight from the
REM  console, so it hangs forever the moment this script is driven from a pipe
REM  or a CI step. This waits the same way for a person and still works when
REM  stdin is redirected.
set "GO="
set /p "GO=   Press Enter to return to the menu... "
goto :menu

:menu_exit
echo.
echo    The servers keep running in their own windows.
echo    Choose 2 next time to stop them.
echo.
call :sleep 1
goto :eof


REM ===========================================================================
REM  START
REM ===========================================================================
:cmd_start
call :banner "Starting CogniBazaar"

REM -- 1. Docker data services ------------------------------------------------
REM  Containers first, and waited on: the API opens its Postgres pool at boot,
REM  so starting it against a container that is still initialising just means it
REM  dies on connect. `up -d` is idempotent - already-running containers are
REM  reported as Running and left alone.
set "_DATA_FATAL=0"
call :require_docker
if "%DOCKER_OK%"=="1" (
    echo [ .. ] Starting data containers: %DATA_SERVICES%
    docker compose up -d --wait --wait-timeout %WAIT_TIMEOUT% %DATA_SERVICES%
    if errorlevel 1 (
        echo [WARN ] Compose did not report every container healthy in %WAIT_TIMEOUT%s.
        call :verify_data_services
    ) else (
        echo [ OK  ] postgres:%PG_PORT%  redis:%REDIS_PORT%  minio:%MINIO_PORT%
    )
) else (
    echo         Without a reachable engine there are no data services, and so
    echo         nothing for the API to connect to.
    set "_DATA_FATAL=1"
)

REM  Postgres is the one failure that cannot be worked around. Carrying on
REM  without it buries the real cause under a few hundred connection refusals in
REM  the API window, which is a far worse thing to hand someone than one line
REM  saying the database never came up.
if "!_DATA_FATAL!"=="1" (
    echo.
    echo [FAIL ] Postgres is not running, so the API has no database. Stopping
    echo         here rather than starting servers that can only fail.
    echo         Run "cognibazaar logs" to see why, then start again.
    goto :eof
)
echo.

REM -- 2. Dependencies -------------------------------------------------------
if not exist "node_modules\" (
    echo [ .. ] node_modules missing - running npm install. This takes a while.
    call npm install
    if errorlevel 1 (
        echo [FAIL ] npm install failed. Fix the errors above and retry.
        goto :eof
    )
)

REM -- 3. Application servers ------------------------------------------------
REM  Each gets its own window so its logs stay readable and it can be stopped
REM  individually. Titles are what "stop" and "status" match on.
call :start_app "CogniBazaar API"        "%API_PORT%"   "npm run dev:api"
call :start_app "CogniBazaar Storefront" "%WEB_PORT%"   "npm run dev:web"
call :start_admin

echo.
echo [ .. ] Waiting for the servers to accept connections...
call :wait_for_port %API_PORT%   "API"
call :wait_for_port %WEB_PORT%   "Storefront"
call :wait_for_port %ADMIN_PORT% "Admin"

call :print_urls
call :open_browsers
echo.
echo Leave the three server windows open. Run "cognibazaar stop" to shut down.
goto :eof


REM ===========================================================================
REM  STOP
REM ===========================================================================
:cmd_stop
call :banner "Stopping CogniBazaar"

call :kill_port %WEB_PORT%   "Storefront"
call :kill_port %API_PORT%   "API"
call :kill_port %ADMIN_PORT% "Admin"

REM  Close the console windows the ports were serving from.
for %%T in ("CogniBazaar API" "CogniBazaar Storefront" "CogniBazaar Admin") do (
    taskkill /FI "WINDOWTITLE eq %%~T" /T /F >nul 2>&1
)

REM  The containers go down with the apps. Output is deliberately not sent to
REM  nul: seeing each container stop by name is the only confirmation the person
REM  running this gets that the data services actually went down.
set "_STOP_FAILED=0"
call :require_docker
if "%DOCKER_OK%"=="1" (
    echo.
    call :docker_stop_all
    echo.
    echo [ .. ] Container state now:
    REM  `--profile "*"` here for the same reason as in :docker_stop_all - the
    REM  default filtering hides exactly the containers most likely to have been
    REM  missed, so this readout used to confirm a stop that had not happened.
    docker compose --profile "*" ps -a --format "  {{.Name}}  {{.Status}}"
    echo.
    echo [ OK  ] Stopped, not removed. The containers listed above still exist,
    echo         which is why Docker Desktop goes on showing them and marks
    echo         their images "in use" - that is what makes the next start
    echo         instant, and it is not a failed stop. Check the Containers tab
    echo         rather than Images: every one of them reads Exited.
    echo         Run "cognibazaar down" to remove them outright. Your data lives
    echo         in named volumes and survives either way.
) else (
    echo [ -- ] Skipping the containers - Docker is not reachable.
    echo        Anything already running stays running.
    set "_STOP_FAILED=1"
)
echo.
REM  Only claim success once the containers have actually been re-checked.
REM  Announcing "Everything stopped" unconditionally is what made a failed stop
REM  indistinguishable from a clean one.
if "!_STOP_FAILED!"=="1" (
    echo [FAIL ] Not everything stopped - see above.
) else (
    echo [ OK  ] Everything stopped.
)
goto :eof


REM ===========================================================================
REM  DOWN - full teardown
REM ===========================================================================
REM  `stop` leaves the containers in place because that is what makes the next
REM  start instant. The cost is that Docker Desktop keeps listing them and keeps
REM  marking their images "in use", which looks exactly like a stop that did not
REM  work. This is the command for when you want them actually gone.
REM
REM  Deliberately no `-v`. The named volumes hold the database, the uploads and
REM  the backups, and there is no undo for those. `db-reset` is the one command
REM  allowed to destroy data, and it asks first.
:cmd_down
call :banner "Removing the containers"

call :kill_port %WEB_PORT%   "Storefront"
call :kill_port %API_PORT%   "API"
call :kill_port %ADMIN_PORT% "Admin"
for %%T in ("CogniBazaar API" "CogniBazaar Storefront" "CogniBazaar Admin") do (
    taskkill /FI "WINDOWTITLE eq %%~T" /T /F >nul 2>&1
)

call :require_docker
if "%DOCKER_OK%"=="0" (
    echo [ -- ] Skipping the containers - Docker is not reachable.
    goto :eof
)
echo.
echo [ .. ] Removing every %PROJECT% container and its network
docker compose --profile "*" down -t %STOP_TIMEOUT%

REM  Same reasoning as :docker_stop_all - compose only removes what it can still
REM  see in the current docker-compose.yml, so anything left over from an older
REM  version of the file has to be found by its project label instead.
call :project_containers
if defined _ALL_NAMES (
    echo [WARN ] Compose left these behind:!_ALL_NAMES!
    echo [ .. ] Removing them directly by project label
    for %%c in (!_ALL_NAMES!) do docker rm -f %%c
    call :project_containers
    if defined _ALL_NAMES echo [FAIL ] Could not remove:!_ALL_NAMES!
)

echo.
echo [ .. ] Data kept:
docker volume ls --filter "label=com.docker.compose.project=%PROJECT%" --format "        {{.Name}}"
echo.
echo [ OK  ] Containers removed. Docker Desktop should now show nothing under
echo         Containers for this project, and the images drop back to unused.
echo         Your database, uploads and backups are in the volumes above and
echo         were not touched - the next start rebuilds the containers around
echo         them, which takes a few seconds longer than a plain start.
goto :eof


REM ===========================================================================
REM  RESTART / STATUS
REM ===========================================================================
:cmd_restart
call :cmd_stop
echo.
echo [ .. ] Pausing so ports are fully released...
call :sleep 3
call :cmd_start
goto :eof


:cmd_status
call :banner "CogniBazaar status"
call :port_status %WEB_PORT%   "Storefront"
call :port_status %API_PORT%   "API       "
call :port_status %ADMIN_PORT% "Admin     "
echo.
where docker >nul 2>&1
if errorlevel 1 (
    echo Docker      : CLI not found on PATH
) else (
    docker info >nul 2>&1
    if errorlevel 1 (
        echo Docker      : engine not responding
    ) else (
        echo Data services:
        REM  `-a` matters: without it compose lists only *running* containers, so
        REM  a correctly stopped stack printed an empty section here and looked
        REM  exactly like a stop that had silently failed.
        REM  `--profile "*"` matters for the opposite reason: without it the
        REM  profile-gated services are filtered out of the listing entirely, so
        REM  a meilisearch or clickhouse left running was invisible here.
        docker compose --profile "*" ps -a --format "  {{.Name}}  {{.Status}}"
    )
)
echo.
call :print_urls
goto :eof


REM ===========================================================================
REM  SINGLE SERVICES
REM ===========================================================================
REM  Restarting one app without disturbing the other two - the common case when
REM  only the API changed, or when one dev server has wedged.

:cmd_api
call :banner "Restarting the API"
call :kill_port %API_PORT% "API"
call :sleep 2
call :start_app "CogniBazaar API" "%API_PORT%" "npm run dev:api"
call :wait_for_port %API_PORT% "API"
echo.
echo   http://localhost:%API_PORT%   docs: http://localhost:%API_PORT%/api/docs
goto :eof


:cmd_web
call :banner "Restarting the storefront"
call :kill_port %WEB_PORT% "Storefront"
call :sleep 2
call :start_app "CogniBazaar Storefront" "%WEB_PORT%" "npm run dev:web"
call :wait_for_port %WEB_PORT% "Storefront"
echo.
echo   http://localhost:%WEB_PORT%   http://%LAN_IP%:%WEB_PORT%
goto :eof


:cmd_admin
call :banner "Restarting the admin control plane"
call :kill_port %ADMIN_PORT% "Admin"
call :sleep 2
call :start_admin
call :wait_for_port %ADMIN_PORT% "Admin"
echo.
echo   http://localhost:%ADMIN_PORT%   http://%LAN_IP%:%ADMIN_PORT%
goto :eof


REM ===========================================================================
REM  DATA SERVICES
REM ===========================================================================

:cmd_data
call :banner "Data services only"
call :require_docker
if "%DOCKER_OK%"=="0" goto :eof
echo [ .. ] Starting %DATA_SERVICES%
docker compose up -d %DATA_SERVICES%
if errorlevel 1 (
    echo [FAIL ] docker compose failed. See the output above.
    goto :eof
)
echo.
echo [ OK  ] postgres localhost:%PG_PORT%   redis localhost:%REDIS_PORT%   minio localhost:%MINIO_PORT%
echo         MinIO console http://localhost:%MINIO_CONSOLE_PORT%
goto :eof


:cmd_seed
call :banner "Seeding the database"
call :require_docker
if "%DOCKER_OK%"=="0" goto :eof
REM  Waited on rather than slept on. A fixed three seconds is not enough for a
REM  cold volume, and the seed then failed on connect for reasons that had
REM  nothing to do with the seed.
echo [ .. ] Making sure Postgres is up first
docker compose up -d --wait --wait-timeout %WAIT_TIMEOUT% postgres
if errorlevel 1 (
    echo [FAIL ] Postgres did not become healthy - not seeding.
    goto :eof
)
echo [ .. ] Running the seed
call npm run db:seed --workspace apps/api
if errorlevel 1 (
    echo [FAIL ] Seeding failed. See the output above.
    goto :eof
)
echo.
echo [ OK  ] Seeded. Demo sign-ins:
echo         customer@cognibazaar.dev / Demo@1234
echo         seller@cognibazaar.dev   / Seller@1234
goto :eof


REM  Destructive: drops every table and reseeds. Asks first, every time - there
REM  is no undo, and the orders and issued documents in there are the only copy.
:cmd_db_reset
call :banner "Reset the database"
echo   This DROPS every table in the "cognibazaar" database and reseeds it.
echo   Orders, sellers, and issued documents are all lost.
echo.
set "CONFIRM="
set /p "CONFIRM=Type RESET to continue, anything else to cancel: "
if /i not "!CONFIRM!"=="RESET" (
    echo.
    echo [ -- ] Cancelled. Nothing was changed.
    goto :eof
)
call :require_docker
if "%DOCKER_OK%"=="0" goto :eof
echo.
echo [ .. ] Resetting
call npm run db:reset --workspace apps/api
if errorlevel 1 (
    echo [FAIL ] Reset failed. See the output above.
    goto :eof
)
echo [ OK  ] Database reset and reseeded.
goto :eof


REM ===========================================================================
REM  BUILD / VERIFY / MAINTAIN
REM ===========================================================================

REM  Production builds. Stops the dev servers first: nest and next both write to
REM  the same dist/.next a running watcher holds open, and the build then fails
REM  on a file lock rather than on anything actually wrong with the code.
:cmd_build
call :banner "Production build"
set "_WAS_RUNNING=0"
call :is_listening %WEB_PORT%
if "!_LISTENING!"=="1" set "_WAS_RUNNING=1"
call :is_listening %API_PORT%
if "!_LISTENING!"=="1" set "_WAS_RUNNING=1"
if "!_WAS_RUNNING!"=="1" (
    echo [ .. ] Stopping the dev servers so their build output is not locked
    call :kill_port %WEB_PORT% "Storefront"
    call :kill_port %API_PORT% "API"
    call :sleep 2
    echo.
)

echo [ .. ] Building the API
call npm run build --workspace apps/api
if errorlevel 1 goto :build_failed
echo [ .. ] Building the admin
call npm run build --workspace apps/admin
if errorlevel 1 goto :build_failed
echo [ .. ] Building the storefront
call npm run build --workspace apps/web
if errorlevel 1 goto :build_failed

echo.
echo [ OK  ] All three built.
if "!_WAS_RUNNING!"=="1" echo         Run "cognibazaar start" to bring the dev servers back.
goto :eof

:build_failed
echo.
echo [FAIL ] Build failed. See the output above.
goto :eof


:cmd_test
call :banner "Test suites"
set "_TEST_FAIL=0"
echo [ .. ] API
call npm test --workspace apps/api
if errorlevel 1 set "_TEST_FAIL=1"
echo.
echo [ .. ] Storefront
call npm test --workspace apps/web
if errorlevel 1 set "_TEST_FAIL=1"
echo.
echo [ .. ] Admin
call npm test --workspace apps/admin
if errorlevel 1 set "_TEST_FAIL=1"
echo.
if "!_TEST_FAIL!"=="1" (
    echo [FAIL ] One or more suites failed - scroll up for which.
) else (
    echo [ OK  ] All suites passed.
)
goto :eof


:cmd_install
call :banner "Installing dependencies"
call npm install
if errorlevel 1 (
    echo [FAIL ] npm install failed.
    goto :eof
)
echo [ .. ] Generating the Prisma client
call npm run prisma:generate --workspace apps/api
echo.
echo [ OK  ] Dependencies installed.
goto :eof


REM  Build caches only. Never touches node_modules - that is what "install" is
REM  for - and never touches the database.
:cmd_clean
call :banner "Clearing build caches"
call :is_listening %WEB_PORT%
if "!_LISTENING!"=="1" (
    echo [ .. ] Stopping the storefront - .next cannot be removed while it runs
    call :kill_port %WEB_PORT% "Storefront"
    call :sleep 2
)
if exist "apps\web\.next"   rmdir /s /q "apps\web\.next"   2>nul
if exist "apps\api\dist"    rmdir /s /q "apps\api\dist"    2>nul
if exist "apps\admin\dist"  rmdir /s /q "apps\admin\dist"  2>nul
if exist "apps\web\tsconfig.tsbuildinfo" del /q "apps\web\tsconfig.tsbuildinfo" 2>nul
echo [ OK  ] Removed .next, dist and stale tsbuildinfo.
echo         node_modules and your database were left alone.
goto :eof


REM  Prerequisites and port conflicts, before blaming the app.
:cmd_doctor
call :banner "Environment check"

where node >nul 2>&1
if errorlevel 1 (
    echo Node        : NOT FOUND on PATH
) else (
    for /f "delims=" %%v in ('node --version 2^>nul') do echo Node        : %%v
)

where npm >nul 2>&1
if errorlevel 1 (
    echo npm         : NOT FOUND on PATH
) else (
    for /f "delims=" %%v in ('npm --version 2^>nul') do echo npm         : %%v
)

where docker >nul 2>&1
if errorlevel 1 (
    echo Docker      : NOT FOUND on PATH
) else (
    docker info >nul 2>&1
    if errorlevel 1 (
        echo Docker      : installed, engine NOT responding
    ) else (
        echo Docker      : running
    )
)

if exist "node_modules\" (
    echo Dependencies: installed
) else (
    echo Dependencies: MISSING - run "cognibazaar install"
)

if exist ".env" (
    echo .env        : present
) else (
    echo .env        : MISSING - copy .env.example to .env
)

echo LAN address : %LAN_IP%
echo.
echo Ports:
call :port_status %WEB_PORT%   "  Storefront"
call :port_status %API_PORT%   "  API       "
call :port_status %ADMIN_PORT% "  Admin     "
call :port_status %PG_PORT%    "  Postgres  "
call :port_status %REDIS_PORT% "  Redis     "
call :port_status %MINIO_PORT% "  MinIO     "
goto :eof


REM ===========================================================================
REM  INFO
REM ===========================================================================

:cmd_logs
call :require_docker
if "%DOCKER_OK%"=="0" goto :eof
echo Following data-service logs. Press Ctrl+C to stop.
echo.
docker compose logs -f %DATA_SERVICES%
goto :eof


:cmd_open
call :print_urls
call :open_browsers
goto :eof


:cmd_urls
call :print_urls
goto :eof


:cmd_help
echo.
echo   CogniBazaar - development stack control
echo.
echo   Usage:  cognibazaar ^<command^>
echo.
echo   Lifecycle
echo     start        Data services + API + storefront + admin, then open the
echo                  storefront and the admin control plane in a browser.
echo     stop         Stop the three app servers and the data containers. The
echo                  containers are stopped, not removed, so Docker Desktop
echo                  still lists them - that is normal and makes restarts fast.
echo     down         Remove the containers and their network outright, for when
echo                  you want Docker showing nothing for this project. Your
echo                  database, uploads and backups are kept.
echo     restart      stop followed by start.
echo     status       Which ports are listening and which containers are up.
echo.
echo   One service at a time
echo     api          Restart just the API         ^(port %API_PORT%^)
echo     web          Restart just the storefront  ^(port %WEB_PORT%^)
echo     admin        Restart just the admin       ^(port %ADMIN_PORT%^)
echo.
echo   Data
echo     data ^| db    Start Postgres, Redis and MinIO only.
echo     seed         Seed the database with the demo catalog and accounts.
echo     db-reset     Drop every table and reseed. Asks for confirmation.
echo.
echo   Build and verify
echo     build        Production build of all three apps.
echo     test         Run every test suite.
echo     install      npm install + generate the Prisma client.
echo     clean        Remove .next / dist build caches. Keeps node_modules.
echo     doctor       Check Node, npm, Docker, .env and port conflicts.
echo.
echo   Info
echo     logs         Follow the data-service container logs.
echo     open         Open the browser tabs without touching the servers.
echo     urls         Print the local and network URLs.
echo     help         This message.
echo.
echo   Run it with no command - or just double-click it - for a numbered menu.
echo.
goto :eof


REM ===========================================================================
REM  HELPERS
REM ===========================================================================

:banner
echo.
echo ===========================================================================
echo   %~1
echo ===========================================================================
echo.
goto :eof


REM  :require_docker  ->  sets DOCKER_OK to 1 or 0, explaining itself when 0
REM
REM  The engine check is a wait, not a single probe. Docker Desktop takes the
REM  better part of a minute to accept API calls after login, so one bare
REM  `docker info` fails for anyone who opens this shortly after booting - and
REM  the script then skipped every container and carried on, which reads exactly
REM  like "start does not start the containers".
:require_docker
set "DOCKER_OK=0"
where docker >nul 2>&1
if errorlevel 1 (
    echo [WARN ] Docker CLI not found on PATH.
    echo         Install Docker Desktop: https://docs.docker.com/desktop/
    goto :eof
)

docker info >nul 2>&1
if not errorlevel 1 (
    set "DOCKER_OK=1"
    goto :eof
)

call :start_docker_desktop
echo [ .. ] Waiting for the Docker engine...
for /l %%n in (1,1,%ENGINE_RETRIES%) do (
    docker info >nul 2>&1
    if not errorlevel 1 (
        echo [ OK  ] Docker engine is up.
        set "DOCKER_OK=1"
        goto :eof
    )
    call :sleep 1
)
echo [WARN ] The Docker engine never responded.
echo         Open Docker Desktop, wait until it reports "Engine running",
echo         then run this again.
goto :eof


REM  Launching Docker Desktop rather than only telling the person to launch it:
REM  a stopped engine is the single most common reason the containers do not
REM  come up, and this script is already in the business of starting things.
REM  If it is not installed at either standard path this is a no-op, and the
REM  wait in :require_docker then times out with an explanation.
:start_docker_desktop
set "_DD="
if exist "%ProgramFiles%\Docker\Docker\Docker Desktop.exe" set "_DD=%ProgramFiles%\Docker\Docker\Docker Desktop.exe"
if exist "%LOCALAPPDATA%\Docker\Docker Desktop.exe"        set "_DD=%LOCALAPPDATA%\Docker\Docker Desktop.exe"
if not defined _DD goto :eof
tasklist /FI "IMAGENAME eq Docker Desktop.exe" 2>nul | find /i "Docker Desktop.exe" >nul
if not errorlevel 1 goto :eof
echo [ .. ] Docker Desktop is not running - launching it.
start "" "!_DD!"
goto :eof


REM  The LAN address, so the stack can be opened from a phone on the same
REM  network. Picks the IPv4 address of the interface holding the default route,
REM  which is the one a phone can actually reach - enumerating adapters instead
REM  tends to return a Hyper-V or WSL virtual address that nothing can route to.
:detect_lan_ip
set "LAN_IP="
for /f "usebackq delims=" %%i in (`powershell -NoProfile -ExecutionPolicy Bypass -Command ^
    "(Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway -ne $null -and $_.NetAdapter.Status -eq 'Up' } | Select-Object -First 1 -ExpandProperty IPv4Address).IPAddress" 2^>nul`) do set "LAN_IP=%%i"
if "%LAN_IP%"=="" set "LAN_IP=localhost"
goto :eof


:print_urls
echo.
echo   ---------------------------------------------------------------------
echo     Local                          Network
echo   ---------------------------------------------------------------------
echo     Storefront   http://localhost:%WEB_PORT%      http://%LAN_IP%:%WEB_PORT%
echo     Admin        http://localhost:%ADMIN_PORT%      http://%LAN_IP%:%ADMIN_PORT%
echo     API          http://localhost:%API_PORT%      http://%LAN_IP%:%API_PORT%
echo     API docs     http://localhost:%API_PORT%/api/docs
echo     Seller hub   http://localhost:%WEB_PORT%/seller  http://%LAN_IP%:%WEB_PORT%/seller
echo     MinIO        http://localhost:%MINIO_CONSOLE_PORT%
echo   ---------------------------------------------------------------------
echo     Postgres localhost:%PG_PORT%   Redis localhost:%REDIS_PORT%   MinIO S3 localhost:%MINIO_PORT%
echo   ---------------------------------------------------------------------
echo.
goto :eof


:open_browsers
echo [ .. ] Opening the storefront and the admin control plane
start "" "http://localhost:%WEB_PORT%"
REM  A beat between the two so the browser reuses one window rather than racing
REM  to launch twice from cold.
call :sleep 2
start "" "http://localhost:%ADMIN_PORT%"
goto :eof


REM  The admin needs --host: Vite binds to localhost only by default, so without
REM  it the network URL would refuse connections from a phone.
REM
REM  This deliberately calls the workspace script directly rather than the root
REM  `dev:admin` alias. The alias is itself an `npm run`, and the `--` separator
REM  is consumed by the outer npm rather than passed through, so
REM  `npm run dev:admin -- --host 0.0.0.0` resolves to
REM  `npm run dev --workspace apps/admin --host 0.0.0.0`, where npm parses
REM  --host as one of its own flags and exits with EUNKNOWNCONFIG.
:start_admin
call :start_app "CogniBazaar Admin" "%ADMIN_PORT%" "npm run dev --workspace apps/admin -- --host 0.0.0.0"
goto :eof


REM  :start_app <window title> <port> <command>
REM  Skips anything already listening, so running "start" twice does not end in
REM  a pile of EADDRINUSE windows.
:start_app
set "_TITLE=%~1"
set "_PORT=%~2"
set "_CMD=%~3"
call :is_listening %_PORT%
if "!_LISTENING!"=="1" (
    echo [SKIP ] %_TITLE% - port %_PORT% is already in use
    goto :eof
)
echo [ .. ] %_TITLE% on port %_PORT%
start "%_TITLE%" cmd /k "title %_TITLE% && cd /d "%~dp0" && %_CMD%"
goto :eof


REM  :is_listening <port>  ->  sets _LISTENING to 1 or 0
:is_listening
set "_LISTENING=0"
for /f "tokens=*" %%a in ('netstat -ano ^| findstr /r /c:":%~1 .*LISTENING" 2^>nul') do set "_LISTENING=1"
goto :eof


REM  :wait_for_port <port> <label>  - poll for up to ~60s
:wait_for_port
set "_W_PORT=%~1"
set "_W_NAME=%~2"
for /l %%n in (1,1,60) do (
    call :is_listening !_W_PORT!
    if "!_LISTENING!"=="1" (
        echo [ OK  ] !_W_NAME! is up on port !_W_PORT!
        goto :eof
    )
    call :sleep 1
)
echo [WARN ] !_W_NAME! did not come up on port !_W_PORT! within 60s.
echo         Check its window for the error.
goto :eof


REM  :kill_port <port> <label>
:kill_port
set "_K_PORT=%~1"
set "_K_NAME=%~2"
set "_K_HIT=0"
for /f "tokens=5" %%p in ('netstat -ano ^| findstr /r /c:":%_K_PORT% .*LISTENING" 2^>nul') do (
    if not "%%p"=="0" (
        taskkill /F /PID %%p /T >nul 2>&1
        if not errorlevel 1 set "_K_HIT=1"
    )
)
if "!_K_HIT!"=="1" (
    echo [ OK  ] %_K_NAME% stopped ^(port %_K_PORT%^)
) else (
    echo [ -- ] %_K_NAME% was not running ^(port %_K_PORT%^)
)
goto :eof


REM  :sleep <seconds>
REM
REM  ping rather than timeout.exe, for two reasons. A GNU coreutils "timeout"
REM  earlier on PATH - git-for-Windows, MSYS, WSL interop - shadows the Windows
REM  one and rejects /t outright, and Windows' own timeout.exe refuses to run at
REM  all when stdin is redirected. ping ships with every Windows install and
REM  cares about neither. It sends the first packet immediately and waits one
REM  second between packets, so N seconds of delay needs N+1 packets.
:sleep
set /a "_SLEEP_N=%~1 + 1" >nul
ping -n %_SLEEP_N% 127.0.0.1 >nul 2>&1
goto :eof


REM  :docker_stop_all  - stop every container belonging to this compose project.
REM
REM  `--profile "*"` rather than a service list, and this is the whole bug that
REM  made "stop" untrustworthy. Compose filters profile-gated services out of
REM  every command unless their profile is active - including `stop` with no
REM  arguments at all - so `docker compose stop postgres redis minio` left
REM  meilisearch and clickhouse running while the script went on to report
REM  "Everything stopped". The wildcard selects all profiles, which is what stop
REM  should have meant from the start.
REM
REM  Kept as a subroutine because a `for ... in (...)` nested inside an
REM  `if (...)` block has its parentheses parsed by the outer block.
REM  Sets _STOP_FAILED to 1 if anything survives.
:docker_stop_all
echo [ .. ] Stopping every %PROJECT% container
docker compose --profile "*" stop -t %STOP_TIMEOUT%

call :running_containers
if not defined _RUNNING_NAMES goto :eof

REM  Something outlived compose - typically a container created by an earlier
REM  version of docker-compose.yml, whose service no longer exists in the file.
REM  Compose cannot see those at all, but the project label is stamped on the
REM  container itself, so `docker stop` still reaches them.
echo [WARN ] Still up after compose stop:!_RUNNING_NAMES!
echo [ .. ] Stopping those directly by project label
for %%c in (!_RUNNING_NAMES!) do docker stop -t %STOP_TIMEOUT% %%c

call :running_containers
if defined _RUNNING_NAMES (
    echo [FAIL ] These would not stop:!_RUNNING_NAMES!
    set "_STOP_FAILED=1"
)
goto :eof


REM  :running_containers  ->  _RUNNING_NAMES, space-separated, undefined if none
REM
REM  By label, not by name. The old code hardcoded "cognibazaar-postgres-1" and
REM  friends, which goes wrong the moment the project name changes or compose
REM  scales a service past a single replica.
:running_containers
set "_RUNNING_NAMES="
for /f "delims=" %%n in ('docker ps --filter "label=com.docker.compose.project=%PROJECT%" --format "{{.Names}}" 2^>nul') do set "_RUNNING_NAMES=!_RUNNING_NAMES! %%n"
goto :eof


REM  :project_containers  ->  _ALL_NAMES, every container of this project in any
REM  state, running or exited. :running_containers answers "is it still up",
REM  this one answers "does it still exist" - which is the question `down` and
REM  Docker Desktop's image "in use" marker both actually turn on.
:project_containers
set "_ALL_NAMES="
for /f "delims=" %%n in ('docker ps -a --filter "label=com.docker.compose.project=%PROJECT%" --format "{{.Names}}" 2^>nul') do set "_ALL_NAMES=!_ALL_NAMES! %%n"
goto :eof


REM  :is_container_running <service>  ->  _C_RUNNING 1 or 0
:is_container_running
set "_C_RUNNING=0"
for /f "delims=" %%i in ('docker ps -q --filter "label=com.docker.compose.project=%PROJECT%" --filter "label=com.docker.compose.service=%~1" 2^>nul') do set "_C_RUNNING=1"
goto :eof


REM  :verify_data_services  - called when `up --wait` gave up, to say which of
REM  the three is actually missing instead of leaving the person to guess.
REM  Sets _DATA_FATAL when Postgres is one of them.
:verify_data_services
for %%s in (%DATA_SERVICES%) do (
    call :is_container_running %%s
    if "!_C_RUNNING!"=="1" (
        echo         %%s : running
    ) else (
        echo         %%s : NOT RUNNING
        if /i "%%s"=="postgres" set "_DATA_FATAL=1"
    )
)
goto :eof


REM  :data_status  - one line of container state for the menu, so it answers
REM  "did they actually stop?" without a trip to `status` or Docker Desktop.
REM  `docker ps` rather than `docker info` as the reachability probe: it is the
REM  call being made anyway, and it returns in a fraction of the time on a menu
REM  that redraws after every action.
:data_status
docker ps -q >nul 2>&1
if errorlevel 1 (
    echo    Data       : Docker engine not responding
    goto :eof
)
call :running_containers
if defined _RUNNING_NAMES (
    echo    Data       : RUNNING  !_RUNNING_NAMES!
) else (
    echo    Data       : stopped
)
goto :eof


REM  :port_status <port> <label>
:port_status
call :is_listening %~1
if "!_LISTENING!"=="1" (
    echo %~2 : RUNNING   port %~1
) else (
    echo %~2 : stopped   port %~1
)
goto :eof
