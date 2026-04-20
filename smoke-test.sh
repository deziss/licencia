#!/bin/bash
echo "Testing API health..."
curl -s http://localhost:3003/api/v1/health || echo "API UNREACHABLE"
echo -e "\nTesting Frontend..."
curl -s http://localhost:3002 | grep "<title>" || echo "FRONTEND UNREACHABLE"
