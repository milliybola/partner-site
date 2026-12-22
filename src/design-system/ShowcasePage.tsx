import React, { useState } from 'react';
import { Badge, Button, Card, Elapsed, Kbd, Money, Segmented, StateView, StatusBadge, useUndoDemo } from './showcaseParts';
import { t } from '../core/i18n';

/**
 * #/ui — dizayn tizimining «tirik» hujjati: barcha bloklar va 5 holat bir joyda.
 * Yangi komponent qo'shilsa — shu sahifaga ham qo'shiladi (kod ko'rib chiqilganda tekshiriladi).
 */
const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section>
    <h3 className="text-[12px] font-extrabold uppercase tracking-wider text-muted mb-3">{title}</h3>
    {children}
  </section>
);

const STATUSES = ['PENDING', 'ACCEPTED', 'PREPARING', 'READY_FOR_PICKUP', 'ON_THE_WAY', 'DELIVERED', 'CANCELLED', 'REJECTED'];

const ShowcasePage: React.FC = () => {
  const [seg, setSeg] = useState<'today' | 'week' | 'month'>('today');
  const undoDemo = useUndoDemo();
  return (
    <div className="min-h-screen bg-canvas p-8">
      <div className="max-w-[1200px] mx-auto">
        <h1 className="text-[32px] font-black text-ink tracking-tight">{t('ds.title')}</h1>
        <p className="text-muted font-semibold mt-1 mb-8">{t('ds.subtitle')}</p>
        <Card className="grid grid-cols-2 gap-x-10 gap-y-8">
          <Section title={t('ds.buttons')}>
            <div className="flex flex-wrap gap-2.5 items-center">
              <Button>{t('k2.pay')}</Button>
              <Button variant="outline">{t('k2.openBill')}</Button>
              <Button variant="danger-soft">{t('common.cancel')}</Button>
              <Button variant="ghost">{t('common.close')}</Button>
            </div>
            <div className="flex flex-wrap gap-2.5 items-center mt-3">
              <Button size="xl">XL · 56</Button>
              <Button size="md">MD · 44</Button>
              <Button size="sm">SM · 36</Button>
              <Button variant="outline" size="sm">
                {t('k2.addFood')} <Kbd>F2</Kbd>
              </Button>
            </div>
          </Section>

          <Section title={t('ds.statuses')}>
            <div className="flex flex-wrap gap-2">
              {STATUSES.map((s) => (
                <StatusBadge key={s} status={s} />
              ))}
            </div>
            <h3 className="text-[12px] font-extrabold uppercase tracking-wider text-muted mt-5 mb-3">{t('ds.money')}</h3>
            <div className="flex flex-wrap gap-6 items-baseline font-black text-ink">
              <Money value={1284000} currency className="text-[24px]" />
              <Money value={-30000} className="text-[18px]" />
              <Money value={null} pending className="text-[14px]" />
            </div>
          </Section>

          <Section title={t('ds.elapsed')}>
            <div className="flex gap-5">
              <Elapsed minutes={12} kind="table" />
              <Elapsed minutes={26} kind="table" />
              <Elapsed minutes={52} kind="table" />
              <Elapsed minutes={7} kind="pending" />
            </div>
            <h3 className="text-[12px] font-extrabold uppercase tracking-wider text-muted mt-5 mb-3">{t('ds.segmented')}</h3>
            <Segmented
              value={seg}
              onChange={setSeg}
              options={[
                { value: 'today', label: 'Bugun' },
                { value: 'week', label: '7 kun' },
                { value: 'month', label: '30 kun' },
              ]}
            />
          </Section>

          <Section title={t('ds.undoTitle')}>
            <p className="text-[13px] text-muted font-semibold mb-3">{t('ds.undoText')}</p>
            <div className="flex gap-2.5 items-center">
              <Button variant="outline" onClick={undoDemo.run}>
                {t('ds.undoTry')}
              </Button>
              <Badge tone={undoDemo.on ? 'danger' : 'success'}>{undoDemo.on ? t('k2.soldOut') : t('k2.available')}</Badge>
            </div>
          </Section>

          <div className="col-span-2">
            <Section title={t('ds.states')}>
              <div className="grid grid-cols-5 gap-3">
                {(['loading', 'empty', 'error', 'offline', 'noAccess'] as const).map((s) => (
                  <div key={s} className="border border-edge rounded-2xl p-3 min-h-[190px]">
                    <div className="text-[12px] font-extrabold text-ink mb-1">{s}</div>
                    <StateView
                      state={s}
                      title={s === 'empty' ? t('k2.noTables') : undefined}
                      text={s === 'empty' ? t('k2.noTablesHint') : s === 'offline' ? t('k2.billOffline') : undefined}
                      error={s === 'error' ? new Error('Network Error') : undefined}
                      onRetry={s === 'error' ? () => undefined : undefined}
                    />
                  </div>
                ))}
              </div>
            </Section>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default ShowcasePage;
