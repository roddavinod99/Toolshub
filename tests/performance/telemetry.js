// Preloaded only into the isolated load-test child.
const delay = require("node:perf_hooks").monitorEventLoopDelay({ resolution: 10 });
delay.enable();
let start, cpu;
process.on("message", command => {
  if (command === "start") {
    delay.reset();
    start = performance.now();
    cpu = process.cpuUsage();
    process.send("ready");
  } else if (command === "sample") {
    const usage = process.cpuUsage(cpu);
    process.send({
      cpu: (usage.user + usage.system) / 1000 / (performance.now() - start) * 100,
      rssMiB: process.memoryUsage.rss() / 1048576,
      loopP99: delay.percentile(99) / 1e6
    });
  }
});
