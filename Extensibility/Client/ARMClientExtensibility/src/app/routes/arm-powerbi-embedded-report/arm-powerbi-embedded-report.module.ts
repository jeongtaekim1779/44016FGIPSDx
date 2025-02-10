import { CommonModule } from "@angular/common";
import { NgModule } from "@angular/core";

import { ARMPowerbiEmbeddedReportComponent } from "./arm-powerbi-embedded-report.component";
import { ARMPowerbiEmbeddedReportRoutingModule } from "./arm-powerbi-embedded-report.routing.module";
/**
 * Import the modules that are used for the AreaExampleComponent
 *
 */
@NgModule({
  imports: [ARMPowerbiEmbeddedReportRoutingModule, CommonModule],
  declarations: [ARMPowerbiEmbeddedReportComponent]
})
export class ARMPowerbiEmbeddedReportModule {}
