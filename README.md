# Alcatraz Maze

A static quiz station for physical ticket rewards.

## Open

Open `index.html` for one-group-at-a-time check-in and the student question bank.

Open `admin.html` for settings and the protected answer station.

The settings password is:

```text
admin
```

## Sounds

The admin answer station has a Sound On/Off button. It uses audio files from `public/assets/sounds/`.

Background music attribution:

Music: `Caribbean` by Zambolino. Source: `https://freetouse.com/music`.

## Notes

This version does not need a local server. It stores groups, scores, questions, and solved cards in the browser using `localStorage`.

Because it is static, live state is shared between tabs on the same browser/origin. If different phones or laptops open the site from an online host, they will not share one leaderboard unless a backend/database is added later.
