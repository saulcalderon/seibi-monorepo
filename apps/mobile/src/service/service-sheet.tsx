import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { errorMessage } from '@/data/errors';
import type { ServiceRecord, VehicleView } from '@/data/garage/types';
import { useProfile } from '@/data/profile/queries';
import { useWithdrawService } from '@/data/service/mutations';
import { serviceTitle } from '@/data/service/title';
import type { MaintenanceTask } from '@/data/task/catalog';
import { formatDay, formatDistance, formatUsd } from '@/lib/format';
import { taskIcon } from '@/lib/task-icon';
import { useTaskLabel } from '@/reminders/due-row';
import { SheetMessage, WithGarage } from '@/reminders/sheet-parts';
import { Button } from '@/ui/button';
import { Icon, type IconName } from '@/ui/icon';
import { SheetBody, SheetHeader } from '@/ui/sheet';
import { Text } from '@/ui/text';
import { confirm, notify } from '@/ui/toast';

import { findService } from './service-form';

/** One Service (`/service?serviceId=`): what was done and what it cost, its receipt, and the ways to fix or remove it. */
export function ServiceSheet({ serviceId }: { serviceId?: string }) {
  const { t } = useTranslation();
  return (
    <WithGarage testID="service-detail">
      {({ vehicles, tasks }) => {
        const found = serviceId ? findService(vehicles, serviceId) : null;
        return found ? (
          <Detail {...found} tasks={tasks} />
        ) : (
          <SheetMessage testID="service-gone">
            <Text tone="muted">{t('serviceForm.missing.body')}</Text>
          </SheetMessage>
        );
      }}
    </WithGarage>
  );
}

function Detail({ vehicle, service, tasks }: { vehicle: VehicleView; service: ServiceRecord; tasks: readonly MaintenanceTask[] }) {
  const { t } = useTranslation();
  const router = useRouter();
  const label = useTaskLabel(tasks, useProfile().data?.knowledgeLevel);
  const withdraw = useWithdrawService();
  const remove = async () => {
    const ok = await confirm({
      title: t('serviceForm.withdraw.title'),
      message: t('serviceForm.withdraw.body'),
      confirmLabel: t('serviceForm.withdraw.confirm'),
      cancelLabel: t('common.cancel'),
      destructive: true,
    });
    if (!ok) return;
    try {
      await withdraw.mutateAsync(service.id);
      notify.success(t('serviceForm.withdraw.done'));
      router.back();
    } catch (e) {
      notify.error(errorMessage(e, t));
    }
  };
  return (
    <SheetBody testID="service-detail">
      <SheetHeader title={serviceTitle(service, label, t)} subtitle={[vehicle.model, service.type === 'repair' ? t('service.repair') : null].filter(Boolean).join(' · ')} onClose={() => router.back()} testID="service-detail" />
      {service.totalCost != null ? (
        <Text testID="service-detail-total" step="display" family="display" numeric>
          {formatUsd(service.totalCost, service.totalCost % 1 !== 0)}
        </Text>
      ) : null}
      <View style={styles.facts}>
        <Fact icon="calendar" text={formatDay(service.performedOn, 'long')} />
        {service.reading != null ? <Fact icon="mileage" text={formatDistance(service.reading, vehicle.measure)} /> : null}
        {service.shop ? <Fact icon="location" text={service.shop} /> : null}
      </View>
      {service.items.length > 1 || service.items.some((i) => i.cost != null || i.partBrand || i.partNumber) ? (
        <View style={styles.lines}>
          {service.items.map((item) => (
            <View key={item.id} style={styles.line}>
              <Icon name={taskIcon(item.taskCode)} size="md" />
              <View style={styles.grow}>
                <Text weight={600}>{item.taskCode ? label(item.taskCode) : item.name}</Text>
                {item.partBrand || item.partNumber ? (
                  <Text step="subhead" tone="muted" selectable>
                    {[item.partBrand, item.partNumber].filter(Boolean).join(' ')}
                  </Text>
                ) : null}
              </View>
              {item.cost != null ? (
                <Text weight={600} numeric>
                  {formatUsd(item.cost, true)}
                </Text>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}
      {service.notes ? <Text tone="muted">{service.notes}</Text> : null}
      <View style={styles.actions}>
        {service.invoicePath ? <Button testID="service-detail-invoice" variant="tonal" size="lg" icon="receipt" block label={t('service.invoice')} onPress={() => router.push({ pathname: '/invoice', params: { serviceId: service.id } })} /> : null}
        <Button testID="service-detail-edit" size="lg" block label={t('common.edit')} onPress={() => router.replace({ pathname: '/record-service', params: { serviceId: service.id } })} />
        <Button testID="service-detail-withdraw" variant="ghostDanger" size="lg" block label={t('service.remove')} loading={withdraw.isPending} onPress={() => void remove()} />
      </View>
    </SheetBody>
  );
}

function Fact({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View style={styles.fact}>
      <Icon name={icon} size="sm" tone="muted" />
      <Text style={styles.grow}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  grow: {
    flex: 1,
  },
  facts: {
    gap: theme.space[1.5],
  },
  fact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[2.5],
  },
  lines: {
    gap: theme.space[3],
    padding: theme.space[4],
    borderRadius: theme.radius['3xl'],
    borderCurve: 'continuous',
    backgroundColor: theme.colors.surface3,
  },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[3],
  },
  actions: {
    gap: theme.space[2],
  },
}));
