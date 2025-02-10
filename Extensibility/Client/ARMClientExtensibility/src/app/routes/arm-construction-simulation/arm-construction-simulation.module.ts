import { CommonModule } from "@angular/common";
import { NgModule } from "@angular/core";

import { ARMConstructionSimulationComponent } from "./arm-construction-simulation.component";
import { ARMConstructionSimulationRoutingModule } from "./arm-construction-simulation.routing.module";

/**
 * Import the modules that are used for the AreaExampleComponent
 *
 */
@NgModule({
  imports: [ARMConstructionSimulationRoutingModule, CommonModule],
  declarations: [ARMConstructionSimulationComponent]
})
export class ARMConstructionSimulationModule {}
