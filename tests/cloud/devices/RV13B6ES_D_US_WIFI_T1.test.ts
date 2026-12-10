import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import DUT from '@/cloud/devices/RV13B6ES_D_US_WIFI_T1'
import type { Metadata } from '@/cloud/thinq'
import { MockHAConnection, MockThinq1Device, buf } from '@/tests/helpers/mocks'

const DEVICE_ID = 'test-id'
const MODEL_ID = 'RV13B6ES_D_US_WIFI'
const META: Metadata = { modelId: MODEL_ID, modelName: MODEL_ID, swVersion: 'QC_Modem_1.2.80' }

// Real 24-byte monitoring payloads from a DLEX3700V on QC_Modem_1.2.80, each tied to the panel action that
// produced it. Payload offset n is the ThinQ2 record's rec[n + 1].

// Normal, as selected by the dial: Energy Saver on by default (payload[15] bit 0x02), 57 minutes.
const NORMAL_ENERGY_SAVER = buf('01 00 39 00 39 03 00 03 04 00 01 00 00 00 00 aa 00 00 00 00 00 00 00 64')
// The same course after pressing Energy Saver off: the estimate drops to 41 minutes.
const NORMAL = buf('01 00 29 00 29 03 00 03 04 00 01 00 00 00 00 a8 00 00 00 00 00 00 00 64')
// Antibacterial: an hour-plus estimate (1h10), Very dry, High.
const ANTIBACTERIAL = buf('01 01 0a 01 0a 08 00 05 05 00 01 00 00 00 00 a8 00 00 00 00 00 00 00 64')
// Steam Fresh defaults to 2 load items (payload[22]).
const STEAM_FRESH = buf('01 00 0a 00 0a 15 00 00 04 00 01 00 00 00 00 a8 00 00 00 00 00 00 02 64')
// The Downloaded dial position.
const DOWNLOADED = buf('01 00 3b 00 3b 1a 00 05 05 00 01 00 00 00 00 a8 00 00 00 00 64 00 00 64')
// Air Dry has no temperature setting.
const AIR_DRY = buf('01 00 1e 00 1e 11 00 00 00 00 01 00 00 00 00 a8 00 00 00 00 00 00 00 64')
// Speed Dry with the temperature stepped Ultra Low -> High, five seconds apart.
const SPEED_DRY_TEMPS = [
    buf('01 00 19 00 19 10 00 00 01 00 01 00 00 00 00 a8 00 00 00 00 00 00 00 64'),
    buf('01 00 19 00 19 10 00 00 02 00 01 00 00 00 00 a8 00 00 00 00 00 00 00 64'),
    buf('01 00 19 00 19 10 00 00 03 00 01 00 00 00 00 a8 00 00 00 00 00 00 00 64'),
    buf('01 00 19 00 19 10 00 00 04 00 01 00 00 00 00 a8 00 00 00 00 00 00 00 64'),
    buf('01 00 19 00 19 10 00 00 05 00 01 00 00 00 00 a8 00 00 00 00 00 00 00 64'),
]
// Speed Dry after More Time x3, then Less Time x2: the panel read 28, then 26.
const MORE_TIME_3 = buf('01 00 1c 00 1c 10 00 00 05 00 01 03 00 00 00 a8 00 00 00 00 00 00 00 64')
const MORE_TIME_1 = buf('01 00 1a 00 1a 10 00 00 05 00 01 01 00 00 00 a8 00 00 00 00 00 00 00 64')
// Control Lock held on, then Remote Start turned on (after Control Lock was released).
const CONTROL_LOCK = buf('01 00 1a 00 1a 10 00 00 05 00 01 01 00 00 01 a8 00 00 00 00 00 00 00 64')
const REMOTE_START = buf('01 00 1a 00 1a 10 00 00 05 00 01 01 00 00 00 a9 00 00 00 00 00 00 00 64')
// Option buttons pressed on Perm Press, each on its own.
const TURBO_STEAM = buf('01 00 20 00 20 04 00 03 03 00 00 00 00 00 00 ac 00 00 00 00 00 00 00 64')
const REDUCE_STATIC = buf('01 00 1e 00 1e 04 00 03 03 00 00 00 00 00 02 a8 00 00 00 00 00 00 05 64')
const WRINKLE_CARE = buf('01 00 20 00 20 04 00 03 03 00 00 00 00 00 10 a8 00 00 00 00 00 00 02 64')
const DAMP_DRY_SIGNAL = buf('01 00 20 00 20 04 00 03 03 00 00 00 00 00 08 a8 00 00 00 00 00 00 02 64')
// Time Dry at 60 minutes, with the Signal button then stepped Low -> High -> Off.
const TIME_DRY_SIGNAL = [
    buf('01 01 00 01 00 12 00 00 05 05 00 00 00 00 00 a8 00 00 00 00 00 00 00 64'),
    buf('01 00 28 00 28 12 00 00 05 03 01 00 00 00 00 a8 00 00 00 00 00 00 00 64'),
    buf('01 00 28 00 28 12 00 00 05 03 04 00 00 00 00 a8 00 00 00 00 00 00 00 64'),
    buf('01 00 28 00 28 12 00 00 05 03 00 00 00 00 00 a8 00 00 00 00 00 00 00 64'),
]

// A real Speed Dry run on High: started, paused and switched to Medium, resumed, then left to finish.
// payload[19] (the ThinQ2 rec[20]) holds the previous phase across every transition.
const RUN_STARTS = buf('32 00 19 00 19 10 00 00 05 00 01 00 00 00 00 a8 00 00 00 01 00 00 00 64')
const RUN_PAUSES = buf('03 00 19 00 19 10 00 00 05 00 01 00 00 00 40 a8 00 00 32 32 00 00 00 64')
const RUN_RESUMES_MEDIUM = buf('32 00 19 00 19 10 00 00 03 00 01 00 00 00 00 a8 00 00 32 03 00 00 00 64')
const RUN_COUNTS_DOWN = buf('32 00 16 00 19 10 00 00 03 00 01 00 00 00 00 a8 00 01 04 03 00 00 00 64')
const RUN_COOLING = buf('33 00 05 00 19 10 00 00 03 00 01 00 00 00 00 a8 00 03 28 32 00 00 00 64')
// End bumps the initial estimate by a minute (25 -> 26), as the ThinQ2 unit's End frame does (10 -> 11).
const RUN_ENDS = buf('04 00 01 00 1a 10 00 00 03 00 01 00 00 00 40 a8 00 03 3c 33 00 00 00 64')
// End -> Off 28 seconds later: course and temperature drop to their zero sentinel.
const RUN_SETTLES_OFF = buf('00 00 01 00 01 00 00 00 00 00 01 00 00 00 40 a8 00 03 3c 04 00 00 00 64')

function feed(payloads: Buffer[]) {
    const ha = new MockHAConnection()
    const thinq = new MockThinq1Device(DEVICE_ID, META)
    const dev = new DUT(ha.asConnection(), thinq, META)
    dev.start()
    for (const p of payloads) thinq.emit('data', p)
    return ha.devices[DEVICE_ID].properties
}

describe('RV13B6ES_D_US_WIFI over ThinQ1', () => {
    test('starts monitoring on connect', () => {
        const ha = new MockHAConnection()
        const thinq = new MockThinq1Device(DEVICE_ID, META)
        new DUT(ha.asConnection(), thinq, META).start()
        assert.ok(thinq.sent.some((m) => JSON.stringify(m).includes('"CmdOpt":"Start"')))
    })

    test('the payload decodes at the ThinQ2 offsets shifted by one', () => {
        const p = feed([NORMAL])
        assert.equal(p.power, 'ON')
        assert.equal(p.status, 'Standby')
        assert.equal(p.course, 'Normal')
        assert.equal(p.dry_level, 'Normal')
        assert.equal(p.temp, 'Mid High')
        assert.equal(p.remaining_time, 41)
        assert.equal(p.initial_time, 41)
        assert.equal(p.signal, 'Low')
        assert.equal(p.error, 'OFF')
    })

    test('an hour-plus estimate folds hour and minute into one value', () => {
        const p = feed([ANTIBACTERIAL])
        assert.equal(p.course, 'Antibacterial')
        assert.equal(p.dry_level, 'Very')
        assert.equal(p.temp, 'High')
        assert.equal(p.remaining_time, 70)
    })

    test('energy saver is payload[15] bit 0x02 and stretches the estimate', () => {
        const on = feed([NORMAL_ENERGY_SAVER])
        assert.equal(on.energy_saver, 'ON')
        assert.equal(on.remaining_time, 57)
        const off = feed([NORMAL_ENERGY_SAVER, NORMAL])
        assert.equal(off.energy_saver, 'OFF')
        assert.equal(off.remaining_time, 41)
    })

    test('courses and their defaults', () => {
        const fresh = feed([STEAM_FRESH])
        assert.equal(fresh.course, 'Steam Fresh')
        assert.equal(fresh.load_item, 2)
        assert.equal(feed([DOWNLOADED]).course, 'Super Dry')
        const air = feed([AIR_DRY])
        assert.equal(air.course, 'Air Dry')
        assert.equal(air.temp, 'Not selected')
        assert.equal(air.dry_level, 'Not selected')
    })

    test('every temperature step', () => {
        const seen = SPEED_DRY_TEMPS.map((t) => feed([t]).temp)
        assert.deepEqual(seen, ['Ultra Low', 'Low', 'Medium', 'Mid High', 'High'])
    })

    test('More/Less Time is a signed trim of the course default', () => {
        const more = feed([MORE_TIME_3])
        assert.equal(more.more_less_time, 3)
        assert.equal(more.remaining_time, 28)
        assert.equal(feed([MORE_TIME_3, MORE_TIME_1]).remaining_time, 26)
    })

    test('control lock and remote start sit in different bitfields', () => {
        const lock = feed([CONTROL_LOCK])
        assert.equal(lock.child_lock, 'ON')
        assert.equal(lock.remote_start, 'OFF')
        const remote = feed([CONTROL_LOCK, REMOTE_START])
        assert.equal(remote.child_lock, 'OFF')
        assert.equal(remote.remote_start, 'ON')
    })

    test('option buttons each set their own bit', () => {
        const steam = feed([TURBO_STEAM])
        assert.equal(steam.turbo_steam, 'ON')
        assert.equal(steam.energy_saver, 'OFF')

        const stat = feed([REDUCE_STATIC])
        assert.equal(stat.reduce_static, 'ON')
        assert.equal(stat.load_item, 5)

        const wrinkle = feed([WRINKLE_CARE])
        assert.equal(wrinkle.wrinkle_care, 'ON')
        assert.equal(wrinkle.reduce_static, 'OFF')

        const damp = feed([DAMP_DRY_SIGNAL])
        assert.equal(damp.damp_dry_signal, 'ON')
        assert.equal(damp.wrinkle_care, 'OFF')
    })

    test('Time Dry and the signal volume', () => {
        const [sixty, low, high, off] = TIME_DRY_SIGNAL
        const p = feed([sixty])
        assert.equal(p.course, 'Time Dry')
        assert.equal(p.remaining_time, 60)
        assert.equal(feed([low]).signal, 'Low')
        assert.equal(feed([high]).signal, 'High')
        assert.equal(feed([off]).signal, 'Off')
    })

    test('a real run: Drying -> Paused -> Drying -> Cooling -> End', () => {
        const run = [RUN_STARTS, RUN_PAUSES, RUN_RESUMES_MEDIUM, RUN_COUNTS_DOWN, RUN_COOLING, RUN_ENDS]
        const statuses = run.map((_, i) => feed(run.slice(0, i + 1)).status)
        assert.deepEqual(statuses, ['Drying', 'Paused', 'Drying', 'Drying', 'Cooling', 'End'])

        const paused = feed([RUN_STARTS, RUN_PAUSES])
        assert.equal(paused.power, 'ON')
        assert.equal(paused.temp, 'High')
        assert.equal(feed([RUN_STARTS, RUN_PAUSES, RUN_RESUMES_MEDIUM]).temp, 'Medium')

        const cooling = feed(run.slice(0, 5))
        assert.equal(cooling.remaining_time, 5)
        assert.equal(cooling.initial_time, 25) // the initial estimate stays put while the countdown runs

        assert.equal(feed(run).initial_time, 26)
    })

    test('the run settles to Off and clears the selection', () => {
        const p = feed([RUN_ENDS, RUN_SETTLES_OFF])
        assert.equal(p.power, 'OFF')
        assert.equal(p.status, 'Off')
        assert.equal(p.course, 'None')
        assert.equal(p.temp, 'Not selected')
        assert.equal(p.remaining_time, 0)
        assert.equal(p.initial_time, 0)
    })

    test('a payload of another length is ignored', () => {
        const p = feed([NORMAL, buf('01 00 39 00 39 03 00 03 04')])
        assert.equal(p.remaining_time, 41)
    })
})
