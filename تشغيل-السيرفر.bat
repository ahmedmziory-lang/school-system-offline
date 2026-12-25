@echo off
chcp 65001 >nul
cd /d %~dp0
title School System Server
node server.js
pause
