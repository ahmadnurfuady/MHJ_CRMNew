@echo off
setlocal
REM Pemakaian:
REM   buildpush.bat            -> build & push mhj dan idm (versi 1.0.0)
REM   buildpush.bat mhj        -> hanya vuemhjcrm
REM   buildpush.bat idm        -> hanya vueidmcrm
REM   buildpush.bat idm 1.0.1  -> versi tertentu

set TARGET=%1
if "%TARGET%"=="" set TARGET=all
set VERSION=%2
if "%VERSION%"=="" set VERSION=1.0.0
set REG=registry.siapsoft.com/siapsoft

if /I "%TARGET%"=="mhj" goto mhj
if /I "%TARGET%"=="idm" goto idm
if /I "%TARGET%"=="all" goto mhj
echo Target tidak dikenal: %TARGET% (pakai mhj, idm, atau all)
exit /b 1

:mhj
echo === Build vuemhjcrm:%VERSION% ===
docker build --build-arg BUILD_MODE=production -t %REG%/vuemhjcrm:%VERSION% . || exit /b 1
docker push %REG%/vuemhjcrm:%VERSION% || exit /b 1
if /I "%TARGET%"=="mhj" goto done

:idm
echo === Build vueidmcrm:%VERSION% ===
docker build --build-arg BUILD_MODE=idm -t %REG%/vueidmcrm:%VERSION% . || exit /b 1
docker push %REG%/vueidmcrm:%VERSION% || exit /b 1

:done
echo Selesai.
