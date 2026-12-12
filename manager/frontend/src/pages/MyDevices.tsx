import { DEVICE_STAGES } from '../workflow';
import { WallpaperLibrary } from './WallpaperLibrary';
import { PersonalizationPanel } from '../components/PersonalizationPanel';
import { useEffect, useRef, useState } from "react";
import { Icon } from "../components/Icons";
import { ExistingDeviceSetup } from "../components/ExistingDeviceSetup";
import { useDevelopment } from '../components/DevelopmentContext';
import { useSync } from '../components/SyncContext';

export type SampleDevice = {
    id: string;
    name: string;
    reportedName: string;
    model: string;
};

export const SAMPLE_DEVICES: SampleDevice[] = [
    {
        id: "sample-living-room",
        name: "Living room TV",
        reportedName: "Living room TV",
        model: "Example Android TV · Original launcher installed",
    },
    {
        id: "sample-bedroom",
        name: "Bedroom TV",
        reportedName: "Bedroom TV",
        model: "Example Android TV · Setup not reviewed",
    },
];

type MyDevicesProps = {
  devices: SampleDevice[];
  onRename: (id: string, nickname: string) => string;
  active: boolean;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onSetup: () => void;
};

export function MyDevices({ devices, onRename, active, selectedId, onSelect, onSetup }: MyDevicesProps) {
  const { mode } = useDevelopment();
  const sync = useSync();
  const [route, setRoute] = useState<'list' | 'connect' | 'manage'>('list');
  const [flowId, setFlowId] = useState<string | null>(null);
  const [view, setView] = useState<'overview' | 'wallpapers' | 'appearance' | 'home' | 'nickname'>('overview');
  const [homeChoice, setHomeChoice] = useState<'original' | 'new'>('original');
  const homeReview = useRef<HTMLDialogElement>(null);
  const nicknameDialog = useRef<HTMLDialogElement>(null);
  const nicknameTrigger = useRef<HTMLButtonElement>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [listNickname, setListNickname] = useState('');
  const [listRenameNote, setListRenameNote] = useState('');
  const [reviewed, setReviewed] = useState(false);
  const [nickname, setNickname] = useState('');
  const [renameNote, setRenameNote] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const device = devices.find((item) => item.id === flowId);
  const editingDevice = devices.find((item) => item.id === editingId);
  const targetId = device?.id ?? 'existing-device-draft';
  const targetName = device?.name ?? 'Existing TV draft';
  const currentHome = sync.homeDefault(targetId);
  const canChangeHome = mode === 'demo' && reviewed;
  useEffect(() => { setHomeChoice(currentHome); }, [targetId, currentHome]);
  useEffect(() => { setNickname(device?.name === device?.reportedName ? '' : device?.name ?? ''); }, [device?.id, device?.name, device?.reportedName]);
  useEffect(() => { setRenameNote(''); }, [flowId]);
  useEffect(() => { if (active) { scrollTo({ top: 0 }); heading.current?.focus({ preventScroll: true }); } }, [active, route, view]);
  function connect(id: string | null) { setFlowId(id); if (id) onSelect(id); setReviewed(false); setRoute('connect'); setView('overview'); }
  return <section className={'my-devices my-devices--sequential' + (route === 'list' ? ' my-devices--list' : '')} aria-labelledby="devices-title">
    {route !== 'list' && <button className="button button-link device-back-link" onClick={() => setRoute('list')}><Icon name="arrow-left" size={17}/>Back to My devices</button>}
    <header className="devices-heading"><h1 id="devices-title" ref={heading} tabIndex={-1}>{route === 'list' ? 'My devices' : route === 'connect' ? device ? `Connect ${device.name}` : 'Connect an existing TV' : targetName}</h1><p>{route === 'list' ? 'Choose a saved TV or connect an existing installation. We will guide you one step at a time.' : route === 'connect' ? 'Check this computer, connect to the TV, then review its installation.' : 'Choose what you want to manage.'}</p></header>
    {route === 'list' ? <>
      <div className="device-list" aria-label="Televisions">{devices.map((item) => <div key={item.id} className="device-list-entry"><button type="button" className="device-row" onClick={() => connect(item.id)} aria-pressed={selectedId === item.id}><span className="device-screen-icon"><Icon name="tv" size={36}/></span><span className="device-row-copy"><span className="device-row-title">{item.name}</span><span className="device-row-model">{item.model}</span></span><span className="device-row-state">Check connection</span><Icon name="arrow-right" size={19}/></button><button type="button" className="button button-link device-rename-button" aria-label={`Edit nickname for ${item.name}`} onClick={(event) => { nicknameTrigger.current = event.currentTarget; setEditingId(item.id); setListNickname(item.name === item.reportedName ? '' : item.name); setListRenameNote(''); nicknameDialog.current?.showModal(); }}>Edit nickname</button></div>)}</div>
      {!devices.length && <div className="device-empty"><Icon name="tv" size={42}/><h2>No saved TVs yet</h2><p>Already using the launcher? Connect it below. You do not need to repeat a new-TV installation.</p></div>}
      <div className="device-entry-actions"><button className="button button-primary" onClick={() => connect(null)}>Connect an existing TV<Icon name="arrow-right" size={18}/></button><button className="button button-outline" onClick={onSetup}>Set up a new TV</button></div>
    </> : route === 'connect' ? <ExistingDeviceSetup active={active} devices={devices} selectedDevice={device} onPick={(picked) => { if (picked && devices.some((item) => item.id === picked.id)) { setFlowId(picked.id); onSelect(picked.id); } else { setFlowId(null); } }} onManage={(passed) => { setReviewed(passed); setView('overview'); setRoute('manage'); }}/>
    : <div className="device-manage">
      <ol className="device-stage-strip" aria-label="Existing-TV progress">{DEVICE_STAGES.map((label, index) => <li key={label} aria-current={index === 3 ? 'step' : undefined}><span>{index + 1}</span>{label}</li>)}</ol>
      <p className="diagnostic-note">{reviewed ? 'Demo checks reviewed. No real TV was inspected or changed.' : 'Some checks were skipped for development. Connection and inventory are unverified.'}</p>
      {view !== 'overview' && <button className="button button-link device-back-link" onClick={() => setView('overview')}><Icon name="arrow-left" size={17}/>Back to Manage TV</button>}
      {view === 'overview' ? <div className="device-manage-actions">{([['wallpapers', 'Wallpapers', 'Choose a collection and review syncing.', 'image'], ['appearance', 'Home and screensaver', 'Preview and adjust the two views separately.', 'cog'], ['home', 'Default Home screen', 'Choose which screen opens when you press Home.', 'tv'], ['nickname', 'Device nickname', 'Change the name shown in this manager.', 'tv']] as const).map(([id, title, description, icon]) => <button key={id} onClick={() => setView(id)}><Icon name={icon} size={26}/><span><strong>{title}</strong><small>{description}</small></span><Icon name="arrow-right" size={19}/></button>)}<button onClick={() => connect(flowId)}><Icon name="refresh" size={26}/><span><strong>Check connection again</strong><small>Repeat computer, connection and identity checks.</small></span><Icon name="arrow-right" size={19}/></button></div>
      : view === 'wallpapers' ? <WallpaperLibrary embedded active={active} openingView="all" deviceId={targetId} deviceName={targetName} onOpenDevices={() => setRoute('list')}/>
      : view === 'appearance' ? <PersonalizationPanel targetId={targetId} targetName={targetName}/>
      : view === 'home' ? <section className="home-default-panel"><h2>Default Home screen</h2><p>This choice controls which launcher opens when you press Home. You can change it again later; the original Home application must stay installed and enabled.</p><p role="status">{mode === 'demo' ? `Current Demo choice: ${currentHome === 'new' ? 'New Home screen' : 'Original Home screen'}. No TV setting has been read or changed.` : 'The current TV default has not been read. Changing it requires verified connection, compatibility and recovery support; the real adapter is unavailable.'}</p><fieldset className="task-options"><legend>Choose the screen for the Home button</legend><label className={currentHome === 'new' ? 'recovery-option' : ''}><input type="radio" name="managed-home" checked={homeChoice === 'original'} disabled={!canChangeHome} onChange={() => setHomeChoice('original')}/>{currentHome === 'new' && <Icon name="undo" size={17}/>}Use my original Home screen</label><label><input type="radio" name="managed-home" checked={homeChoice === 'new'} disabled={!canChangeHome} onChange={() => setHomeChoice('new')}/>Use the new Home screen</label></fieldset>{!canChangeHome && mode === 'demo' && <p className="diagnostic-note">Complete the Demo connection and inventory checks before changing this choice. Skipped checks do not establish a connection.</p>}<button className={'button ' + (homeChoice === 'original' ? 'button-recovery' : 'button-primary')} disabled={!canChangeHome || homeChoice === currentHome} onClick={() => homeReview.current?.showModal()}>Review Home-screen change</button></section>
      : <form className="device-nickname-form" onSubmit={(event) => { event.preventDefault(); if (device) setRenameNote(onRename(device.id, nickname)); }}><h2>Device nickname</h2>{device ? <><p>Reported name: {device.reportedName}. A nickname changes only the label in this manager.</p><label className="nickname-field">Nickname<input maxLength={80} value={nickname} placeholder={device.reportedName} onChange={(event) => setNickname(event.target.value)}/></label><button className="button button-primary" type="submit">Save nickname</button><p>Leave it blank to use the reported name.</p><p role="status">{renameNote}</p></> : <p>A verified saved device is needed before its nickname can be changed. The TV inventory adapter is not implemented yet.</p>}</form>}
    </div>}
    <dialog ref={nicknameDialog} className="library-dialog" aria-labelledby="list-nickname-title" onClose={() => { setEditingId(null); nicknameTrigger.current?.focus(); }}><div className="library-dialog-heading"><h2 id="list-nickname-title">Edit TV nickname</h2><button type="button" className="library-icon-button" aria-label="Close nickname editor" onClick={() => nicknameDialog.current?.close()}><Icon name="close"/></button></div>{editingDevice && <form className="device-nickname-form" onSubmit={(event) => { event.preventDefault(); setListRenameNote(onRename(editingDevice.id, listNickname)); }}><p>TV name: {editingDevice.reportedName}. This nickname changes only the label in this manager.</p><label className="nickname-field">Nickname<input autoFocus maxLength={80} value={listNickname} placeholder={editingDevice.reportedName} onChange={(event) => { setListNickname(event.target.value); setListRenameNote(''); }}/></label><p>Leave it blank to use the TV name.</p><button className="button button-primary" type="submit">Save nickname</button><p role="status">{listRenameNote}</p></form>}</dialog>
    <dialog ref={homeReview} className="library-dialog" aria-labelledby="managed-home-review-title"><div className="library-dialog-heading"><h2 id="managed-home-review-title">Review Home-screen change</h2><button className="library-icon-button" aria-label="Close Home review" onClick={() => homeReview.current?.close()}><Icon name="close"/></button></div><p>{targetName}: pressing Home will open the {homeChoice === 'new' ? 'new' : 'original'} Home screen in Demo. Both applications remain available. You can change this choice here again.</p><p className="diagnostic-note">This simulates the choice only. No TV will be contacted.</p><div className="wizard-inline-actions"><button className={'button ' + (homeChoice === 'original' ? 'button-recovery' : 'button-primary')} disabled={!canChangeHome} onClick={() => { if (canChangeHome) sync.setHomeDefault(targetId, homeChoice); homeReview.current?.close(); }}>Confirm Demo Home choice</button><button className="button" onClick={() => homeReview.current?.close()}>Back to choices</button></div></dialog>
  </section>;
}
export default MyDevices;
