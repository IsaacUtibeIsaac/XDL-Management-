import OfficialComms from '../comms/OfficialComms.jsx'
import { xdl } from '../../lib/xdl.js'

const api = {
  contacts: () => xdl('xdl_comms_contacts'),
  list: box => xdl('xdl_comms_list', { p_box: box }),
  open: id => xdl('xdl_comms_open', { p_thread: id }),
  send: ({ to, toManagement, kind, subject, body, thread }) => xdl('xdl_comms_send', {
    p_to: to || null, p_to_management: !!toManagement, p_kind: kind || null,
    p_subject: subject || null, p_body: body, p_thread: thread || null
  }),
  ack: id => xdl('xdl_comms_ack', { p_id: id })
}

export default function XdlComms({ me }) {
  return <OfficialComms api={api} canSeeEverything={!!me.is_ceo} />
}
