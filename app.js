export const throttle = ({
  waitTime = 2000,
  keyGenerator = (req) => req.user?.id || req.ip,
  cleanupInterval = 60000,
  idleTime = 120000,
  maxPending = Infinity,
  maxDelay = Infinity
} = {}) => {

   const throttleStore = new Map();
   
  //* Validate configuration
  if (!Number.isFinite(waitTime) || waitTime < 0)
    throw new Error("waitTime must be a non-negative number");
  
  if (!Number.isFinite(cleanupInterval) || cleanupInterval <= 0)
    throw new Error("cleanupInterval must be greater than 0");
  
  if (!Number.isFinite(idleTime) || idleTime < 0)
    throw new Error("idleTime must be a non-negative number");

  if (maxPending !== Infinity &&(!Number.isInteger(maxPending) || maxPending < 1))
    throw new Error("maxPending must be a positive integer");

  if ( maxDelay !== Infinity && (!Number.isFinite(maxDelay) || maxDelay < 0))
     throw new Error("maxDelay must be a non-negative number");

  

  //*  Automatically remove inactive clients
  const cleanup = setInterval(() => {
    const now = Date.now();

    for (const [key, state] of throttleStore) {
      if (
        state.pending === 0 &&
        now - state.lastActivity >= idleTime
      ) {
        throttleStore.delete(key);
      }
    }
  }, cleanupInterval);

  cleanup.unref?.();

  return (req, res, next) => {
    let key;

    try {
      key = keyGenerator(req);
    } catch (error) {
      return next(error);
    }

    if (key === undefined || key === null || key === "")
      return next(new Error("Invalid throttle key"));
    
    const now = Date.now();
    let state = throttleStore.get(key);

    if (!state) {
      state = {
        nextExecutionAt: now,
        pending: 0,
        lastActivity: now
      };
      throttleStore.set(key, state);
    }

    const executionTime = Math.max(now,state.nextExecutionAt);
    const delay = executionTime - now;
    
    //* Reject if the pending request limit is reached
    if (state.pending >= maxPending)
        return res.status(429).json({error: "Too many pending requests"});


    //* Reject if the calculated delay exceeds the maximum
    if (delay > maxDelay)
      return res.status(429).json({error: "Request queue delay limit exceeded"})
    

    state.nextExecutionAt = executionTime + waitTime;
    state.pending++;
    state.lastActivity = now;
    
    let timer;
    let settled = false;

    const cancel = () => {
      if (settled) return;

      settled = true;
      clearTimeout(timer);

      state.pending--;
      state.lastActivity = Date.now();

      res.removeListener("close", cancel);
    };

    res.once("close", cancel);

    timer = setTimeout(() => {
      if (settled) return;

      settled = true;

      state.pending--;
      state.lastActivity = Date.now(); 
      res.removeListener("close", cancel);

      if (req.aborted || res.destroyed || res.writableEnded)
        return;
      
      next();
    }, delay);
  };
};