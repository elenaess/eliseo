import React from 'react';
import {View, Switch, Pressable} from 'react-native';
import {Check, ChevronRight, type LucideIcon} from 'lucide-react-native';
import {ui, usePlums} from './Plums';
import {Text} from './Typography';
export function Group({label, children}: React.PropsWithChildren<{label: string}>) {
  const p = usePlums();
  return (
    <View style={{gap: 9}}>
      <Text style={{color: p.muted, fontSize: 14, fontWeight: '700', paddingLeft: 12}}>{label}</Text>
      <View style={{backgroundColor: p.panel, borderRadius: 26, overflow: 'hidden'}}>{children}</View>
    </View>
  );
}
export function Row({
  icon: Icon,
  leading,
  title,
  hint,
  selected,
  tap,
  value,
  change,
  disabled,
}: {
  icon: LucideIcon;
  leading?: React.ReactNode;
  title: string;
  hint?: string;
  selected?: boolean;
  tap?: () => void;
  value?: boolean;
  change?: (next: boolean) => void;
  disabled?: boolean;
}) {
  const p = usePlums();
  return (
    <Pressable
      disabled={!tap || disabled}
      accessibilityState={{selected, disabled}}
      accessibilityRole={tap ? 'button' : undefined}
      onPress={tap}
      style={({pressed}) => [
        ui.row,
        {
          minHeight: 72,
          gap: 12,
          paddingVertical: 13,
          paddingHorizontal: 16,
          backgroundColor: pressed ? p.wash : p.panel,
        },
      ]}
    >
      <View style={[ui.center, {width: 36, height: 36, borderRadius: 18, backgroundColor: p.panel2}]}>
        {leading ?? <Icon size={19} color={p.textSoft} />}
      </View>
      <View style={[ui.fill, {gap: 3}]}>
        <Text style={{fontSize: 16, fontWeight: '700', color: p.text}}>{title}</Text>
        {!!hint && (
          <Text selectable={!tap} style={[ui.hint, {color: p.muted}]}>
            {hint}
          </Text>
        )}
      </View>
      {change ? (
        <Switch
          accessibilityLabel={title}
          disabled={disabled}
          value={!!value}
          onValueChange={change}
          trackColor={{false: p.panel3, true: p.accent}}
          thumbColor={value ? p.bg : p.muted}
        />
      ) : selected !== undefined ? (
        selected ? (
          <Check size={19} color={p.accent} />
        ) : null
      ) : tap ? (
        <ChevronRight size={18} color={p.faint} />
      ) : null}
    </Pressable>
  );
}
