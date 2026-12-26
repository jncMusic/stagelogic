// 스테이지로직 운영 대시보드 API (/api/ops/). 동작은 _ops-core.js.
// 필요한 환경 변수: OPS_PASSWORD(운영용 비밀번호, 없으면 ME_PASSWORD 로만), CLASSLOGIC_OPERATOR_KEY (클래스로직 OPERATOR_KEY 와 같은 값) · (선택) CLASSLOGIC_URL
import { createOpsHandler } from './_ops-core.js';

export default createOpsHandler();
