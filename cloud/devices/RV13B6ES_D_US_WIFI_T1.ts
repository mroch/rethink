import { Device as Thinq1Device } from '../thinq1/device'
import { type Connection } from '../homeassistant'
import { type Metadata } from '../thinq'
import T1Device from './t1_device'
import { dryerConfig, publishRecord } from './RV13B6ES_D_US_WIFI'

// LG DLEX3700V electric dryer whose Wi-Fi module (FwVer QC_Modem_1.2.80) registers over ThinQ1 under the
// same model id as the ThinQ2 RV13B6ES_D_US_WIFI. LG's app reports that firmware as current, so these units
// stay on ThinQ1.
//
// The 24-byte monitoring payload is the ThinQ2 current-state record without its leading 0x1b marker:
// payload[n] == rec[n + 1]. Captured side by side with a ThinQ2 unit of the same model, every field the
// ThinQ2 handler decodes lined up at that offset, so the record is handed to the shared decoder as-is.
const STATUS_LENGTH = 24
const RECORD_MARKER = Buffer.from([0x1b])

export default class Device extends T1Device {
    constructor(HA: Connection, thinq: Thinq1Device, meta: Metadata) {
        super(HA, thinq, meta)
        this.setConfig(dryerConfig(meta))
    }

    onStatus(buf: Buffer) {
        if (buf.length !== STATUS_LENGTH) return
        publishRecord(this, Buffer.concat([RECORD_MARKER, buf]))
    }
}
