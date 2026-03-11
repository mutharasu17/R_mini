#!/bin/bash

echo "=== DIAGNOSTIC REPORT ==="
echo ""

echo "1. Checking if Vosk is in package.json:"
grep -i vosk package.json || echo "✅ Not found in package.json"
echo ""

echo "2. Checking if Vosk is installed:"
npm list react-native-vosk 2>&1 | grep -v "npm ERR" || echo "✅ Not installed"
echo ""

echo "3. Checking source code for Vosk:"
grep -r "vosk" App.tsx index.js 2>/dev/null || echo "✅ No Vosk in source"
echo ""

echo "4. Checking if Metro is running:"
ps aux | grep metro | grep -v grep || echo "❌ Metro not running"
echo ""

echo "5. Checking for bundled JS in iOS build:"
find ios/build -name "*.jsbundle" 2>/dev/null || echo "✅ No bundled JS found"
echo ""

echo "6. Checking Xcode scheme (manual check needed):"
echo "   Run: open ios/RobotTracker.xcworkspace"
echo "   Then: Product > Scheme > Edit Scheme > Run > Build Configuration"
echo "   Should be: Debug (not Release)"
echo ""

echo "=== END REPORT ==="
