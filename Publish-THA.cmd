@echo off
setlocal
cd /d "%~dp0"
git --version || goto failed
if not exist .git (
 git init -b main || goto failed
 git remote add origin https://github.com/kismat-star/THA.git || goto failed
)
git remote get-url origin
git add -- .gitignore app lib public tests pdf-assets package.json next.config.mjs setup.mjs preview.mjs shell.mjs ui.mjs room.mjs practice-ui.mjs conference.mjs reminders.mjs restore.mjs practice-test.cjs live-test.cjs booked-test.cjs check-build.cjs staging-test.cjs qa.cjs smoke.cjs tour.cjs walkthrough.py README.md sequence.py toolkits.py Dockerfile .dockerignore Start-THA.cmd STAGING.md render.yaml start-staging.mjs Publish-THA.cmd
git diff --cached --quiet || git commit -m "Prepare THA staging deployment"
git push -u origin main || goto failed
echo THA source pushed. Use the Render Blueprint to deploy the free service.
pause
exit /b 0
:failed
echo Publish stopped. Create an empty private repository under kismat-star named THA and sign into GitHub if prompted.
pause
exit /b 1
