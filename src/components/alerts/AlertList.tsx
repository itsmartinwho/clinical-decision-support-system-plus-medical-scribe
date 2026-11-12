'use client';

import React from 'react';
import { UnifiedAlert, AlertType, AlertSeverity } from '@/types/alerts';
import { 
  Warning as AlertTriangle, 
  Info, 
  WarningCircle as AlertCircle, 
  Pill, 
  Flask as FlaskConical, 
  Brain, 
  Question as HelpCircle, 
  Stethoscope,
  Pulse as Activity,
  CheckCircle,
  XCircle,
  ArrowSquareOut as ExternalLink,
  Clock,
  User
} from '@phosphor-icons/react';

interface AlertListProps {
  alerts: UnifiedAlert[];
  onAccept?: (alertId: string) => void;
  onDismiss?: (alertId: string) => void;
  onNavigate?: (target: string) => void;
  showFilters?: boolean;
  compact?: boolean;
}

export const AlertList: React.FC<AlertListProps> = ({
  alerts,
  onAccept,
  onDismiss,
  onNavigate,
  showFilters = true,
  compact = false
}) => {
  const [expandedIds, setExpandedIds] = React.useState<Record<string, boolean>>({});

  const toggleDetails = (alertId: string) => {
    setExpandedIds(prev => ({ ...prev, [alertId]: !prev[alertId] }));
  };
  // Get icon for alert type
  const getAlertTypeIcon = (type: AlertType) => {
    switch (type) {
      case AlertType.DRUG_INTERACTION:
        return Pill;
      case AlertType.MISSING_LAB_RESULT:
        return FlaskConical;
      case AlertType.COMORBIDITY:
      case AlertType.COMORBIDITY_REMINDER:
        return Activity;
      case AlertType.ASSESSMENT_QUESTION:
        return HelpCircle;
      case AlertType.DIAGNOSTIC_GAP:
        return Brain;
      case AlertType.COMPLEX_CONDITION:
        return Stethoscope;
      default:
        return Info;
    }
  };

  // Get severity styling
  const getSeverityConfig = (severity: AlertSeverity) => {
    switch (severity) {
      case AlertSeverity.CRITICAL:
        return {
          bgColor: 'bg-card border-hairline shadow-card',
          iconColor: 'text-critical',
          titleColor: 'text-critical',
          badgeColor: 'bg-critical-soft text-critical ring-1 ring-critical-line',
          borderAccent: 'border-l-critical'
        };
      case AlertSeverity.WARNING:
        return {
          bgColor: 'bg-card border-hairline shadow-card',
          iconColor: 'text-flag',
          titleColor: 'text-flag',
          badgeColor: 'bg-flag-soft text-flag ring-1 ring-flag-line',
          borderAccent: 'border-l-flag-line'
        };
      case AlertSeverity.INFO:
      default:
        return {
          bgColor: 'bg-card border-hairline shadow-card',
          iconColor: 'text-info',
          titleColor: 'text-info',
          badgeColor: 'bg-iris-soft text-iris ring-1 ring-iris-line',
          borderAccent: 'border-l-iris'
        };
    }
  };

  // Format alert type for display
  const formatAlertType = (type: AlertType) => {
    return type.split('_').map(word => 
      word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
    ).join(' ');
  };

  // Group alerts by category for better organization
  const groupedAlerts = alerts.reduce((groups, alert) => {
    const category = alert.category || 'General';
    if (!groups[category]) {
      groups[category] = [];
    }
    groups[category].push(alert);
    return groups;
  }, {} as Record<string, UnifiedAlert[]>);

  const handleAccept = (alert: UnifiedAlert) => {
    onAccept?.(alert.id);
    if (alert.navigationTarget) {
      onNavigate?.(alert.navigationTarget);
    }
  };

  if (alerts.length === 0) {
    return (
      <div className="text-center py-8">
        <CheckCircle className="mx-auto h-12 w-12 text-ok" />
        <h3 className="mt-2 text-sm font-medium text-ink">No Active Alerts</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          All alerts have been reviewed or no alerts have been generated.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {Object.entries(groupedAlerts).map(([category, categoryAlerts]) => (
        <div key={category} className="space-y-3">
          {/* Category Header */}
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-medium text-ink">
              {categoryAlerts[0]?.alertType ? formatAlertType(categoryAlerts[0].alertType) : 'General'}
            </h3>
            <span className="bg-well text-ink text-xs font-medium px-2.5 py-0.5 rounded-full">
              {categoryAlerts.length} alert{categoryAlerts.length !== 1 ? 's' : ''}
            </span>
          </div>

          {/* Alerts in Category */}
          <div className="space-y-2">
            {categoryAlerts.map((alert) => {
              const severityConfig = getSeverityConfig(alert.severity);
              const TypeIcon = getAlertTypeIcon(alert.alertType);

              return (
                <div
                  key={alert.id}
                  className={`rounded-lg border ${severityConfig.bgColor} ${severityConfig.borderAccent} border-l-[3px] p-4 transition-all hover:shadow-sm`}
                >
                  <div className="flex items-start space-x-3">
                    {/* Alert Type Icon */}
                    <div className="flex-shrink-0">
                      <TypeIcon className={`h-5 w-5 ${severityConfig.iconColor}`} />
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          {/* Title and Badges */}
                          <div className="flex items-center space-x-2 mb-1">
                            <h4 className={`text-sm font-semibold ${severityConfig.titleColor}`}>
                              {alert.title}
                            </h4>
                            <span className={`inline-flex px-2 py-0.5 text-xs font-medium rounded-full ${severityConfig.badgeColor}`}>
                              {alert.severity}
                            </span>
                            <span className="inline-flex px-2 py-0.5 text-xs font-medium rounded-full bg-well text-ink">
                              {formatAlertType(alert.alertType)}
                            </span>
                          </div>

                          {/* Message */}
                          <p className="text-sm text-ink mb-2">
                            {alert.message}
                          </p>

                          {/* Suggestion */}
                          {alert.suggestion && (
                            <div className="mb-3 p-2 bg-card rounded border">
                              <p className="text-xs font-medium text-ink mb-1">
                                Recommended Action:
                              </p>
                              <p className="text-xs text-ink">
                                {alert.suggestion}
                              </p>
                            </div>
                          )}

                          {/* Metadata */}
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground tabular-nums">
                            <div className="flex items-center space-x-1">
                              <Clock className="h-3 w-3" />
                              <span>{new Date(alert.createdAt).toLocaleString()}</span>
                            </div>
                            {alert.confidenceScore && (
                              <span>Confidence: {Math.round(alert.confidenceScore * 100)}%</span>
                            )}
                            {alert.processingModel && (
                              <span>AI Model: {alert.processingModel}</span>
                            )}
                            {alert.isRealTime && (
                              <span className="text-flag font-medium">Real-time</span>
                            )}
                            {alert.isPostConsultation && (
                              <span className="text-info font-medium">Post-consultation</span>
                            )}
                          </div>

                          {/* Expandable Clinical Reasoning Panel */}
                          {alert.sourceReasoning && expandedIds[alert.id] && (
                            <div className="mt-3 rounded-md border border-hairline bg-well/60 p-3 text-xs text-ink-2 space-y-1">
                              <p className="font-medium text-ink">Clinical Reasoning &amp; Evidence</p>
                              <p className="leading-relaxed">{alert.sourceReasoning}</p>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => handleAccept(alert)}
                          className={`inline-flex items-center px-3 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                            alert.severity === AlertSeverity.CRITICAL
                              ? 'bg-critical text-white border-critical-line hover:bg-critical/90'
                              : alert.severity === AlertSeverity.WARNING
                              ? 'bg-flag text-white border-flag-line hover:bg-flag/90'
                              : 'bg-info text-white border-info/30 hover:bg-info/90'
                          }`}
                        >
                          <CheckCircle className="h-3 w-3 mr-1" />
                          Accept &amp; Navigate
                          {alert.navigationTarget && (
                            <ExternalLink className="h-3 w-3 ml-1" />
                          )}
                        </button>
                        
                        <button
                          type="button"
                          onClick={() => onDismiss?.(alert.id)}
                          className="inline-flex items-center px-3 py-1.5 text-xs font-medium text-ink bg-card border border-border rounded-md hover:bg-well/50 transition-colors"
                        >
                          <XCircle className="h-3 w-3 mr-1" />
                          Dismiss
                        </button>

                        {alert.sourceReasoning && (
                          <button
                            type="button"
                            onClick={() => toggleDetails(alert.id)}
                            aria-expanded={Boolean(expandedIds[alert.id])}
                            className="inline-flex items-center px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-ink transition-colors"
                            title="Toggle clinical reasoning details"
                          >
                            <Brain className="h-3 w-3 mr-1" />
                            {expandedIds[alert.id] ? 'Hide Details' : 'Details'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
};

export default AlertList; 