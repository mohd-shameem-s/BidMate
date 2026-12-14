#!/usr/bin/env bash
py -3.10 --version
py -3.10 -m venv .venv
#        .venv\Scripts\Activate.ps1
source .venv/bin/activate
python -m pip install --upgrade pip
pip install -r requirements.txt
python -m uvicorn main:app --reload
