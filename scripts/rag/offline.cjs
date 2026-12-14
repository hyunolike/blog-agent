// --require는 tsx/평가 모듈보다 먼저 실행된다. 반복 평가의 네트워크 연결을 차단한다.
const deny = () => { throw new Error("offline gate: network disabled"); };
globalThis.fetch = deny;
require("node:net").Socket.prototype.connect = deny;
require("node:http").request = deny;
require("node:http").get = deny;
require("node:https").request = deny;
require("node:https").get = deny;
require("node:dgram").createSocket = deny;
