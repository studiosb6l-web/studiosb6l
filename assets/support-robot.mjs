export function makeSupportRobot() {
  const robot = document.createElement('span');
  robot.className = 'support-robot';
  robot.setAttribute('aria-hidden', 'true');
  robot.innerHTML = `
    <span class="support-robot-bot">
      <span class="support-robot-shadow"></span>
      <span class="support-robot-antenna"><i></i></span>
      <span class="support-robot-body"><b></b></span>
      <span class="support-robot-ear support-robot-ear-left"></span>
      <span class="support-robot-ear support-robot-ear-right"></span>
      <span class="support-robot-head">
        <span class="support-robot-visor"><i></i><i></i><b></b></span>
      </span>
      <span class="support-robot-arm"><b></b></span>
    </span>
  `;
  return robot;
}
