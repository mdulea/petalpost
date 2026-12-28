interface Document {
  getElementById(
    id:
      | 'accountForm'
      | 'emailForm'
      | 'passwordForm'
      | 'everywhereForm'
      | 'deleteForm'
      | 'newPasswordForm'
      | 'rsvpForm'
      | 'wishForm'
      | 'deadlineForm'
      | 'addParty'
      | 'updateForm',
  ): HTMLFormElement;
  getElementById(
    id:
      | 'accountResend'
      | 'sendReply'
      | 'withdrawReply'
      | 'acceptCoHostInvite'
      | 'clearDeadline'
      | 'importSubmit'
      | 'publishSeating',
  ): HTMLButtonElement;
  getElementById(
    id:
      | 'search'
      | 'replyLink'
      | 'guestName'
      | 'wishName'
      | 'helpSearch'
      | 'coHostLink'
      | 'deadlineDate'
      | 'importHeader'
      | 'importFile'
      | 'partySearch'
      | 'defaultSeats'
      | 'wishVisibility',
  ): HTMLInputElement;
  getElementById(
    id:
      | 'style'
      | 'color'
      | 'partySize'
      | 'importName'
      | 'importSeats'
      | 'importLang'
      | 'partySort'
      | 'partySubEvent'
      | 'partyLang',
  ): HTMLSelectElement;
  getElementById(id: 'guestNote' | 'wishText' | 'partyName' | 'updateText'): HTMLTextAreaElement;
  getElementById(id: 'guestSections'): HTMLTemplateElement;
  getElementById(id: 'reportLink' | 'quickEdit' | 'homePreview' | 'homeWhatsapp'): HTMLAnchorElement;
  getElementById(id: 'menu'): HTMLDialogElement;
  getElementById(id: 'addTable' | 'entry'): HTMLDetailsElement;
}
interface ParentNode {
  querySelector(selector: '.controls' | '#shareForm'): HTMLFormElement;
  querySelector(
    selector:
      | '.gallery'
      | '.stagePaper'
      | '.stage'
      | '.wish-display'
      | '#trackerWishes .wish-display'
      | '.cta [data-act="sample"]'
      | '#published'
      | '#publish'
      | `[data-wish-id="${string}"]`,
  ): HTMLElement;
  querySelector(selector: '.calendar'): HTMLDetailsElement;
  querySelector(
    selector:
      | '[data-act="undo"]'
      | '[data-act="redo"]'
      | '[data-act="reset"]'
      | '[data-act="match"]'
      | '#shareFile'
      | '#confirmDelete'
      | '[data-act="move"]'
      | `.tabs [data-value="${string}"]`
      | `[data-value="${string}"]`
      | `[data-act="add"][data-value="${string}"]`,
  ): HTMLButtonElement;
  querySelector(selector: 'link[rel="alternate"][hreflang="ro"]'): HTMLLinkElement;
  querySelector(
    selector:
      '#partyFilter input:checked' | '#audiences input[name="audience"]:checked' | `#${string} .sub:last-of-type input`,
  ): HTMLInputElement;
  querySelectorAll(
    selector: '.pill' | '#feedGrid .design' | '[data-field]' | '.faq-group' | '.faq-item' | '[data-act="feature"]',
  ): NodeListOf<HTMLElement>;
  querySelectorAll(
    selector: '.tabs button' | '[data-tab]' | '[role="tab"]' | '#trackerTabs [role="tab"]',
  ): NodeListOf<HTMLButtonElement>;
  querySelectorAll(selector: '[data-create]'): NodeListOf<HTMLAnchorElement>;
  querySelectorAll(selector: '.drop'): NodeListOf<HTMLDetailsElement>;
  querySelectorAll(
    selector: 'input[maxlength], textarea[maxlength]',
  ): NodeListOf<HTMLInputElement | HTMLTextAreaElement>;
}
interface Element {
  closest(
    selector:
      | '[data-act]'
      | '[data-act="switch"]'
      | '.project'
      | '[data-act="detail"], [data-act="sample"], [data-act="favorite"]',
  ): HTMLElement;
}
