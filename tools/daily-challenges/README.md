Script to seed the daily challenges. Used to seed challenges for local or production databases.

To run:

1. Copy the `sample.env` to `.env`.
2. Make sure dependencies are installed.
3. Run the main client with upcoming changes shown - this is so the script can get the challenges from GraphQL.
4. `cd tools/daily-challenges` to go into the `daily-challenges` folder.
5. Run `pnpm seed-daily-challenges` to seed the challenges from the "Dev Playground" superblock to a `DailyCodingChallenges` collection in the `freecodecamp` database.
