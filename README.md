# WebPackConfigReact

A learning project that sets up a React application from scratch with webpack and Babel, alongside an Express server that uses Sequelize with PostgreSQL. The package is named `AndelaPrep`, and [steps.txt](steps.txt) contains the original setup notes.

The React client has a home page at `/` and a login placeholder page at `/login`. Five seconds after mounting, it requests a greeting from the server at `http://localhost:8080/` and logs the response to the browser console.

## Technologies

- React 19, React Router 7 and styled-components 6
- webpack 5 and Babel 7
- Express, EJS, Sequelize 6 and PostgreSQL
- Node.js test runner with jsdom
- ESLint

## Prerequisites

- Node.js 22.22.2 or later in the 22.x series, 24.15.0 or later in the 24.x series, or 26 and later. Use `.nvmrc` to select Node.js 24 with nvm.
- npm
- PostgreSQL, to use the database models or run migrations

## Getting started

```bash
git clone https://github.com/Princesso/WebPackConfigReact.git
cd WebPackConfigReact
nvm use
npm ci
npm start
```

If you do not use nvm, install a supported Node.js version and skip `nvm use`.

Open http://localhost:3000 for the client. The server starts on http://localhost:8080. Set the `PORT` environment variable to change the server port, but note that the client always requests port 8080:

```bash
PORT=8081 npm run start:server
```

## Database setup

Database connections are configured per environment in [server/config/config.json](server/config/config.json). The server selects the configuration using `NODE_ENV`, which defaults to `development`. Edit that file to match your local PostgreSQL user, password and database. The default development database is `tasks` on `127.0.0.1`, using the example user `amanda`. For any deployment, use your own private credentials and avoid committing them.

Create the PostgreSQL user and database to match your configuration. Then apply the migrations to create the `tasks` and `employees` tables:

```bash
npx sequelize-cli db:migrate
```

The [.sequelizerc](.sequelizerc) file points the CLI to the configuration, models and migrations in `server/`. Run the command from the repository root.

## Server routes

| Route | Description |
| --- | --- |
| `GET /` | Returns a JSON greeting |
| `GET /task` | Renders the tasks EJS view |
| `GET /employee` | Renders the employees EJS view |

The task and employee routes currently render example views. Examples of database queries are included as comments in [server/app.js](server/app.js).

## Scripts

| Command | Description |
| --- | --- |
| `npm start` | Start the client and server together |
| `npm run start:client` | Start the webpack development server on port 3000 and open the browser |
| `npm run start:server` | Start the Express server with Babel |
| `npm run build` | Build the production client into `dist/` |
| `npm test` | Run the client and server tests once |
| `npm run lint` | Run ESLint and fail on warnings |

The tests build their own client bundle and mock database queries, so they do not require PostgreSQL. The empty `.test.js` files under `src/components` are placeholders; the active tests are in `test/`.

## Project structure

```text
src/                 React entry point, components and styles
server/app.js        Express application
server/config/       Database configuration
server/migrations/   Sequelize database migrations
server/models/       Task and employee models
server/routes/       Express routes
server/views/        EJS views
test/                Client and server tests
webpack.config.js    Build and development server configuration
```

## Continuous integration and deployment

GitHub Actions runs linting, tests and the production build on Node.js 22 and 24 for pushes to `master` and pull requests targeting `master`.

Deploy the contents of `dist/` to a static web host at the root of a domain. Configure the host to serve `index.html` as a fallback for client-side routes such as `/login`. The Express server does not serve the built client. Before deploying, update the client request in [src/components/App.js](src/components/App.js) from `http://localhost:8080/` to the deployed server URL.

## License

The package metadata declares the ISC license.
