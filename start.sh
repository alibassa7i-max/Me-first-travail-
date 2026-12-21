#!/bin/bash
set -eu
openbox --sm-disable &
sleep 1
exec node server.js
