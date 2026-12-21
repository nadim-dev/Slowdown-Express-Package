# slowdown-http

[![npm version](https://img.shields.io/npm/v/slowdown-express)](https://www.npmjs.com/package/slowdown-express)
[![npm downloads](https://img.shields.io/npm/dm/slowdown-express)](https://www.npmjs.com/package/slowdown-express)
[![License](https://img.shields.io/github/license/nadim-dev/Slowdown-Express-Package)](LICENSE)

A lightweight HTTP request throttling middleware for Express.js.

`slowdown-http` helps control the execution speed of incoming HTTP requests by scheduling requests at configurable intervals. It maintains independent request schedules for different users or clients.

Instead of immediately rejecting requests because of request frequency, it allows requests to wait in a queue and proceed according to the configured schedule.

## Features

- **Request scheduling:** Control the minimum time interval between request executions.
- **Per-client throttling:** Maintain independent schedules for different users or IP addresses.
- **Custom client identification:** Use your own key generator to identify clients.
- **Maximum pending requests:** Limit the number of requests waiting in a client's queue.
- **Maximum queue delay:** Reject requests that would wait longer than the configured limit.
- **Automatic cleanup:** Remove inactive client records from memory.
- **Request cancellation:** Cancel a pending request when its response connection closes.
- **Configurable options:** Customize the middleware to suit your application's needs.

## Installation

```bash
npm install slowdown-http
```

## Quick Start

Import `throttle` into your Express application:

```javascript
import express from "express";
import { throttle } from "slowdown-http";

const app = express();

const requestThrottle = throttle({
  waitTime: 2000
});

app.get("/users", requestThrottle, (req, res) => {
  res.json({
    message: "Users route"
  });
});

app.listen(3000, () => {
  console.log("Server running on port 3000");
});
```

The middleware schedules requests with a minimum interval of 2 seconds between execution slots for the same client.

## Configuration

You can configure the middleware by passing an options object to `throttle()`.

```javascript
const requestThrottle = throttle({
  waitTime: 2000,
  keyGenerator: (req) => req.user?.id || req.ip,
  cleanupInterval: 60000,
  idleTime: 120000,
  maxPending: 10,
  maxDelay: 15000
});
```

### Available Options

| Option | Type | Default | Description |
|---|---|---|---|
| `waitTime` | Number | `20000` | Minimum interval between scheduled request execution times, in milliseconds. |
| `keyGenerator` | Function | `(req) => req.user_id || req.ip` | Generates the identifier used to group requests. |
| `cleanupInterval` | Number | `60000` | How frequently inactive client records are checked, in milliseconds. |
| `idleTime` | Number | `120000` | Minimum inactivity period before a client record can be removed, in milliseconds. |
| `maxPending` | Number | `Infinity` | Maximum number of pending requests per client. |
| `maxDelay` | Number | `Infinity` | Maximum permitted waiting time for a request, in milliseconds. |

### Option Details

#### `waitTime`

Defines the minimum spacing between scheduled execution slots for requests belonging to the same client.

```javascript
throttle({
  waitTime: 2000
});
```

For example, requests from the same client may be scheduled like this:

- First request: immediately.
- Second request: approximately 2 seconds later.
- Third request: approximately 4 seconds later.

#### `keyGenerator`

Determines how clients are identified.

By default:

```javascript
(req) => req.user_id || req.ip
```

You can customize it:

```javascript
throttle({
  keyGenerator: (req) => req.user?.id || req.ip
});
```

You can also use an API key:

```javascript
throttle({
  keyGenerator: (req) => req.headers["x-api-key"] || req.ip
});
```

Make sure your key generator returns a stable identifier for the client.

#### `cleanupInterval`

Controls how frequently the middleware checks for inactive client records.

```javascript
throttle({
  cleanupInterval: 60000
});
```

The cleanup interval runs every 60 seconds.

#### `idleTime`

Determines how long a client must remain inactive before its record becomes eligible for deletion.

```javascript
throttle({
  idleTime: 120000
});
```

A client record is removed only when its pending request count is zero and its inactivity period has reached `idleTime`.

#### `maxPending`

Limits how many requests can be pending for a single client.

```javascript
throttle({
  maxPending: 10
});
```

If the client has already reached the pending request limit, additional requests receive an HTTP `429 Too Many Requests` response.

#### `maxDelay`

Limits how long a request can wait before its scheduled execution.

```javascript
throttle({
  maxDelay: 15000
});
```

If the calculated delay exceeds 15 seconds, the request receives an HTTP `429 Too Many Requests` response.

## Using One Middleware Across Multiple Routes

You can create one middleware instance and reuse it across multiple routes.

```javascript
const apiThrottle = throttle({
  waitTime: 2000
});

app.get("/users", apiThrottle, getUsers);
app.get("/products", apiThrottle, getProducts);
app.get("/orders", apiThrottle, getOrders);
```

All three routes share the same scheduling store.

Requests from the same client share a schedule across these routes, while different clients have independent schedules.

## Using Separate Middleware Instances

You can also create independent middleware instances.

```javascript
const usersThrottle = throttle({
  waitTime: 2000
});

const productsThrottle = throttle({
  waitTime: 5000
});

app.get("/users", usersThrottle, getUsers);
app.get("/products", productsThrottle, getProducts);
```

Each middleware instance maintains its own scheduling store and configuration.

## Queue Limit Responses

When `maxPending` or `maxDelay` is exceeded, the middleware responds with status code `429`.

Pending request limit:

```json
{
  "error": "Too many pending requests"
}
```

Maximum delay exceeded:

```json
{
  "error": "Request queue delay limit exceeded"
}
```

## Important Notes

- This package is designed for Express.js middleware.
- The middleware must be created once and reused rather than instantiated for every incoming request.
- Client schedules are maintained in an in-memory `Map`.
- Each middleware instance has an independent scheduling store.
- In-memory scheduling is limited to a single Node.js process. Multiple processes or servers do not automatically share scheduling state.
- A canceled request releases its pending count, but its previously reserved scheduling slot is not currently reclaimed.
- `maxPending` and `maxDelay` are optional and default to `Infinity`.
- This package focuses on delaying and scheduling requests. It is not a replacement for a conventional rate limiter.

## Error Handling

Invalid configuration options throw errors when the middleware is created.

If the custom `keyGenerator` throws an error, the middleware passes that error to Express using `next(error)`.

If the key generator returns an invalid empty or nullish key, the middleware passes an error to Express.

## License

MIT
