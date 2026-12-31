export function pageFor(fields) {
  const data = key => fields['MULTIFILTER_' + key].replaceAll('>', '&#62').replaceAll('<', '&#60');
  return `<form name="form"><input name="current_page" value="ParentalControl.asp">
    <input name="action_script" value="restart_firewall">
    <input name="productid" value="${fields.productid}">
    <input name="firmver" value="${fields.firmver}">
    <input name="MULTIFILTER_ALL" value="${fields.MULTIFILTER_ALL}"></form>
    <script>
    var MULTIFILTER_MAC = '${data('MAC')}'.replace(/&#62/g, ">");
    var MULTIFILTER_ENABLE = '${data('ENABLE')}'.replace(/&#62/g, ">");
    var MULTIFILTER_DEVICENAME = decodeURIComponent('${encodeURIComponent(fields.MULTIFILTER_DEVICENAME)}').replace(/&#62/g, ">");
    var MULTIFILTER_MACFILTER_DAYTIME_V2 = '${data('MACFILTER_DAYTIME_V2')}'.replace(/&#62/g, ">").replace(/&#60/g, "<");
    $('#radio_block_all').iphoneSwitch('0', function(){});
    </script>`;
}
