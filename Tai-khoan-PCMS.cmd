@echo off
setlocal
title PCMS - Tai khoan dang nhap
echo PCMS - MAT KHAU BAN DAU
echo manager    = Quan ly
echo warehouse  = Thu kho
echo accountant = Ke toan
echo Neu da doi mat khau, hay dung mat khau moi.
echo.
call "%~dp0Start-PCMS.cmd" -Accounts
cls
