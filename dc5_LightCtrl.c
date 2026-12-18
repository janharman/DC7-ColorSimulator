/*
 * dc5_LightCtrl.c
 *
 *  Created on: 16. 2. 2019
 *      Author: Ján Harman
 */

#ifdef COMPILATION_FOR__DLL

/* Includes */
#include <math.h>
//#include <stdlib.h>
#include <string.h>
#include "stm32h5xx.h"
#include "dc5_Globals.h"
#include "dc5_DisplayConst.h"

/* Local Variables and macros */
float 				DimmerChr35[NUM_OF_DIMMERS];
float				DimmerDif60[NUM_OF_DIMMERS];
float				DimmerCalib[NUM_OF_DIMMERS];		// Calibration data according to temperature and chromacity
float 				DimmerPwm[NUM_OF_PWM_CHANNELS] = {0};
float 				DimmerOut[NUM_OF_PWM_CHANNELS];
float				RGBW_other_channels[NUM_OF_DIMMERS];
float				PowerDownWats;
unsigned int		LastCalculationForCCT;
unsigned int		LastCalculationForTMP;
unsigned int		rdm_identifying_ctc;


unsigned int start_delay;
unsigned int worklight_activated;

#if (NUM_OF_PWM_CHANNELS == 6)
volatile uint32_t * const PWMCCR[NUM_OF_PWM_CHANNELS] = {
		&TIM2->CCR3,	// RED
		&TIM2->CCR4,	// GREEN
		&TIM2->CCR2,	// BLUE
		&TIM2->CCR1,	// AMBER
		&TIM3->CCR4,	// DEEP RED
		&TIM3->CCR3		// ROYAL BLUE
};

const float 			RGBW_maximum_power[NUM_OF_PWM_CHANNELS] = {100.0, 135.0, 135.0, 135.0, 135.0, 135.0};
const int 				RGBW_minimum_visible_light[NUM_OF_PWM_CHANNELS] = {2650, 2510, 2930, 2830, 16800, 20960};	// scale 1000000
const int 				RGBW_minimum_visible_light_20k[NUM_OF_PWM_CHANNELS] = {256, 384, 384, 352, 352, 352};	// scale 200000
#endif

#if (NUM_OF_PWM_CHANNELS == 4)
volatile uint32_t * const PWMCCR[NUM_OF_PWM_CHANNELS] = {
		&TIM2->CCR4,
		&TIM2->CCR3,
		&TIM2->CCR2,
		&TIM2->CCR1
};
const float 			RGBW_maximum_power[NUM_OF_PWM_CHANNELS] = {100.0, 135.0, 135.0, 135.0};
const int 				RGBW_minimum_visible_light[NUM_OF_PWM_CHANNELS] = {1280, 1920, 1920, 1760};	// scale 1000000
const int 				RGBW_minimum_visible_light_20k[NUM_OF_PWM_CHANNELS] = {256, 384, 384, 352};	// scale 200000
#endif

unsigned int			OutputAt20kHz;
const int *				RGBW_minimum_active = RGBW_minimum_visible_light;

#define TOTAL_MAX_SHARED_POWER		150.0
#define POWER_255_2					(255U*255U)
#define POWER_255_4					(255U*255U*255U*255U)

/* ----------------------------------------------
 * TIM2: @ 500 Hz PWM Frequency = 2 ms pwm period
 * max PWM counter is 500000
 * 250MHz / 500000 = 500 Hz
 * 
 * TIM2: @ 20000 Hz PWM Frequency = 50 us pwm period
 * max PWM counter is 200000 at DITHER mode
 * 250MHz / 200000 = 1250 Hz x 16 (DITHER mode) = 20000 Hz
 * or
 * 250MHz / 20000 = 12500 x 16 (DITHER mode) = 200000
 *
 * -----------------------------------------------
 * TIM3: @ 4000 Hz PWM Frequency = 250 us pwm period
 * max PWM counter is 1000000 at DITHER mode
 * 250MHz / 1000000 = 250 Hz x 16 (DITHER mode) = 4000 Hz
 * or
 * 250MHz / 4000 = 62500 x 16 (DITHER mode) = 1000000
 * 
 * TIM3: @ 20000 Hz PWM Frequency = 50 us pwm period
 * max PWM counter is 200000 at DITHER mode
 * 250MHz / 200000 = 1250 Hz x 16 (DITHER mode) = 20000 Hz
 * or
 * 250MHz / 20000 = 12500 x 16 (DITHER mode) = 200000
 * -----------------------------------------------
 * 
 * TIM2:
 * TIM2_CH1: AMBER
 * TIM2_CH2: BLUE
 * TIM2_CH3: RED
 * TIM2_CH4: GREEN
 * 
 * TIM3:
 * TIM3_CH3: ROYAL BLUE
 * TIM3_CH4: DEEP RED
 */

/* ----------------------------------------------
 * SPEED CONTROL
 *
 * Rizeni rychlosti metodou rovnomereneho zrychleni a zpomaleni.
 *
 ************************************************/

int							PwmIntOut[NUM_OF_PWM_CHANNELS] = {0};

void TIM2_IRQHandler(void)
{
	TIM2->SR = 0;

	const int * minimum = RGBW_minimum_active;
	float * out = DimmerOut;
	int * poi = PwmIntOut;
	int poi8;
	unsigned int x, y;
	int dif;
	volatile uint32_t * const * ccr = PWMCCR;
	static int delay = 1;
	if (delay--) return;
	delay = 3;

	for (int i=0; i<NUM_OF_PWM_CHANNELS; i++)
	{
		x = *out * (PWM_Total_Period - *minimum);
		if (*out)
		{
			x += *minimum;
		}
		y = x << 8;
		dif = y - *poi;
		if (dif > 0)		// pridavani
		{
			*poi += dif / 64;
		}
		else				// ubirani
		{
			poi8 = *poi >> 8;
			if (poi8 < *minimum)
				*poi += dif / 32;
			else
				*poi += dif / 16;
		}
		unsigned int v = *poi >> 8;
		// TIM3 (dither format) bere duty scale primo v obou rezimech;
		// TIM2 na 500 Hz bezi nativne s 500000 tiky -> duty/2
		if (i < 4 && !OutputAt20kHz)	v >>= 1;	// TIM2: 1000000 -> 500000
		**ccr = v;
//		DebugDataOnDisplay[i] = **ccr;
		poi++;
		ccr++;
		out++;
		minimum++;
	}
}

void Display_BarGraphs(void)
{
	unsigned int * nd = DimmerNormalDisp;
	unsigned int * io = InputOutputVal;
	float * out = DimmerOut;

	for (int i=0; i<NUM_OF_DIMMERS; i++)
	{
		*io++ = (*nd++ * IN_OUT_SIGNAL_BAR_WIDTH / 10000) + ((unsigned int)(*out++ * IN_OUT_SIGNAL_BAR_WIDTH) << 16);
	}
}

void Process_Normalize_For_Calibration(void)
{
	for (int i=0;i<NUM_OF_DIMMERS;i++)
	{
		DimmerPwm[i] = (float)RDM_Calibration_Data_4CH[i]/1000000.0;
	}
}

float _power_sharing(float * ind, float * oud)
{
	const float * maxPw = RGBW_maximum_power;
	float * input = ind;
	int * disp = DispChannelOutput;
	float k;

	float totalPw = 0;
	for (int i=0;i<NUM_OF_PWM_CHANNELS;i++)
		totalPw += *input++ * *maxPw++;

	float recT = 1;
	float maxSharedPower = TOTAL_MAX_SHARED_POWER - PowerDownWats;
	MaxPowerAchieved = totalPw > maxSharedPower;
	if (MaxPowerAchieved)
		recT = maxSharedPower / totalPw;

	unsigned int * out_pc = CWGR_Output_PWM_for_PC;
	for (int i=0;i<NUM_OF_PWM_CHANNELS;i++)
	{
		k = *ind++ * recT;
		*oud++ = k;
		if (i < NUM_OF_DIMMERS)			// display and RDM arrays have only 4 items
		{
			*disp++ = k * 10000.0;
			*out_pc++ = k * 1000000;
		}
	}

	OutputPowerAfterSharing = (totalPw * 10) * recT;

	return totalPw;
}

void Process_PowerSharingCalc(void)
{
	float total = _power_sharing(DimmerPwm, DimmerOut);

	TotalPowerBeforeSharingX10 = total * 10;	// only for display in Service Data
	TotalPowerBeforeSharing = total;	// only for display in Calibration screen
}

#define				POWER_DOWN_TEMPERATURE_START		700
#define				POWER_DOWN_TEMPERATURE_COEFICIENT	0.5
float				TempDiff_forPD = 0;
unsigned int		temp_power_down_delay = 0;

void Process_TemperaturePowerDown(void)
{
	if (temp_power_down_delay) {temp_power_down_delay--; return;}
	temp_power_down_delay = 4;
	int tempDif = (CpuTemperature - POWER_DOWN_TEMPERATURE_START) - TempDiff_forPD;
	TempDiff_forPD += (float)tempDif/32.0;
	if (TempDiff_forPD < 0) TempDiff_forPD = 0;
	PowerDownWats = TempDiff_forPD * POWER_DOWN_TEMPERATURE_COEFICIENT;
	DispPowerCorrection = -PowerDownWats;
}

void Process_ColorBooster(void)
{
	int i;
	const float * normal = RGBW_normalized_squared;
	const float * others = RGBW_other_channels;
	const float * calibr = DimmerCalib;
	float * cboost = DimmerPwm;
	unsigned int * dd = Disp_RGBW_color_booster;

	// ---- B ----
	for (i=0;i<NUM_OF_DIMMERS;i++)
	{
		*cboost = *normal * (*calibr * *others + 1 - *others);
		*dd++ = *cboost * 10000;
		calibr++;
		normal++;
		others++;
		cboost++;
	}
}

void Process_Calculating_Chromacity_for_Temperature(void)
{
	if (LastCalculationForTMP == ExternalTemperature) return;

	LastCalculationForTMP = ExternalTemperature;

	float * chr35 = DimmerChr35;
	float * dif60 = DimmerDif60;
	float * calib = DimmerCalib;
	int	tmpdif = ExternalTemperature - 350;

	// Calculation in absolute numbers [0..1000000]
	for (int i=0;i<NUM_OF_DIMMERS;i++)
	{
		// [result] = [value at 35 deg] + [difference for 60 deg] * [temperature - 35 deg]
		*calib++ = *chr35++ + *dif60++ * tmpdif;
	}
}

/* Values are fetched from FLASH based on stored CCT */

void Process_Calculating_Chromacity_for_35deg(void)
{
	unsigned int chromacity = UnitSettings.CCT;			// CCT is in [0..2]
	if (LastCalculationForCCT == chromacity) return;

	LastCalculationForCCT = chromacity;
	LastCalculationForTMP = 0;					// so that it will be recalculated due to temperature
	float * chr35 = DimmerChr35;
	float * dif60 = DimmerDif60;
	const int * caiL = &FLASH_Calibration_Data[chromacity*8];

	// Calculation in absolute numbers [0..1000000]
	for (int i=0;i<NUM_OF_DIMMERS;i++)
	{
		// values at 35 deg
		*chr35++ = *caiL++ / 1000000.0;
		// difference for 60 deg
		*dif60++ = *caiL++ / 250.0 / 1000000.0;						// difference for 0.1 deg
	}
}

void Process_Relative_Normalize_Inputs(void)
{
	int i;
	float * R = RGBW_relative_normal_input;

	// ---- R ----
	if (RGBW_max_normalized_input > 0)
	{
		for (i=0; i<NUM_OF_DIMMERS; i++)
			*R++ = RGBW_normalized_squared[i] / RGBW_max_normalized_input;
	}
	else
	{
		for (i=0; i<NUM_OF_DIMMERS; i++)
			*R++ = 0;
	}

	// ---- O ----
	RGBW_other_channels[0] = (R[1] + R[2] + R[3]) / 3.0;
	RGBW_other_channels[1] = (R[0] + R[2] + R[3]) / 3.0;
	RGBW_other_channels[2] = (R[0] + R[1] + R[3]) / 3.0;
	RGBW_other_channels[3] = (R[0] + R[1] + R[2]) / 3.0;
}

void Process_Intensity_Normalize(void)
{
	unsigned int ui;
	float * sq = RGBW_normalized_squared;
	RGBW_max_normalized_input = 0;
	for (int i=0; i<NUM_OF_DIMMERS; i++)
	{
		ui = RGBWI_htp_value[i] * RGBWI_htp_value[4];
		DimmerNormalDisp[i] = ui * 10000 / POWER_255_2;
		*sq = (float)(ui * ui) / (float)POWER_255_4;
		Disp_RGBW_Normal_Sq[i] = *sq * 10000.0;
		if (*sq > RGBW_max_normalized_input) RGBW_max_normalized_input = *sq;
		sq++;
	}
}

void Process_All_Sources(void)
{
	int i;
	unsigned int ui;
	unsigned int htp[MAX_USED_DMX_CHANNELS] = {0};

	if (RDM_Identifiing_Device)
	{
		rdm_identifying_ctc--;
		if (rdm_identifying_ctc > 400) rdm_identifying_ctc = 400;
		if (rdm_identifying_ctc > 300)
			RGBWI_htp_value[4] = 0;
		else
		{
			RGBWI_htp_value[4] = (rdm_identifying_ctc > 255)? 255: rdm_identifying_ctc;
			RGBWI_htp_value[2] = 255;
		}
		return;
	}
	else rdm_identifying_ctc = 0;

	Worklight_Active = UnitSettings.WorklightEn;
	if (start_delay) start_delay--;

	if (UnitSettings.ManualMode)
	{
		for (i=0;i<MAX_USED_DIMMING_CHANNELS;i++)
			RGBWI_htp_value[i] = (float)UnitSettings.ManualModLvl[i] * 2.55;
		return;
	}

	// XLR + CRMX DMX
	// HTP PROCESS
	if (DMX_Is_Present & DMX_PR_XLR)
	{
		for (i=0;i<MAX_USED_DMX_CHANNELS;i++)
			htp[i] = DMX_XLR_Value[i];
	}
	if (DMX_Is_Present & DMX_PR_CRMX)
	{
		for (i=0;i<MAX_USED_DMX_CHANNELS;i++)
		{
			ui = DMX_CRMX_Value[i];
			if (htp[i] < ui) htp[i] = ui;
		}
	}

	if (DMX_Is_Present & DMX_PR_ANY)
	{
		worklight_activated = 0;
		for (i=0;i<MAX_USED_DMX_CHANNELS;i++)
			RGBWI_htp_value[i] = htp[i];
		return;
	}

	// DMX is not present, but was presented and Hold Last is ON
	// Old RGBWI_htp_value is valid

	if ((UnitSettings.HoldLast) && (DMX_Is_Present & DMX_PR_FROM_STRT))
	{
		worklight_activated = 0;
		return;
	}

	// Worklight

	if (Worklight_Active && !start_delay)
	{
		if (!worklight_activated)
		{
			worklight_activated = 1;
		}
		Worklight_Active = 3;
		for (i=0;i<MAX_USED_DIMMING_CHANNELS;i++)
			RGBWI_htp_value[i] = (float)UnitSettings.WorklightLvl[i] * 2.55;
		return;
	}

	RGBWI_htp_value[4] = 0;	// To set Intensity to 0 is enough
}

void _process_service__DMX_Source(void)
{
	int i;
	for (i=0;i<MAX_USED_DMX_CHANNELS;i++)	// 7 channels
		RGBWI_htp_value[i] = DMX_XLR_Value[i];

}

void _process_service__Intensity_Normalize(unsigned int intensity)
{
    unsigned int ui;
    for (int i = 0; i < NUM_OF_PWM_CHANNELS; i++)
    {
        ui = RGBWI_htp_value[i] * intensity;      // x * I, max 65025
        DimmerPwm[i] = (float)(ui * ui) / (float)POWER_255_4;  // (x*I)²/255⁴
    }
}

/* 10 ms */

void SetupTimerForPwm(void)
{
	OutputAt20kHz = UnitSettings.Output20kHz;
	TIM2->CR1 = 0;
	TIM3->CR1 = TIM_CR1_DITHEN;		// stop, dithering zustava (lze menit jen pri CEN=0)
	for (int i=0; i<NUM_OF_PWM_CHANNELS; i++)
	{
		*PWMCCR[i] = 0;		// strida 0
		PwmIntOut[i] = 0;
	}
	TIM2->CNT = 0;
	TIM3->CNT = 0;
	if (OutputAt20kHz)
	{
		PWM_Total_Period = PWM_MAXIMUM_PERIOD_VALUE_20kHz;	// 200000 = dither scale (12500 tiku x 16)
		RGBW_minimum_active = RGBW_minimum_visible_light_20k;
		TIM2->ARR = PWM_ARR_DITHER_20kHz;	// perioda 12500 tiku (dither format: integer<<4)
		TIM3->ARR = PWM_ARR_DITHER_20kHz;	// perioda 12500 tiku (dither format: integer<<4)
	}
	else
	{
		PWM_Total_Period = PWM_MAXIMUM_PERIOD_VALUE;		// 1000000 = TIM3 dither scale (62500 tiku x 16)
		RGBW_minimum_active = RGBW_minimum_visible_light;
		TIM2->ARR = PWM_TIM2_PERIOD_COUNTS - 1;	// perioda 500000 tiku nativne (CCR = duty/2)
		TIM3->ARR = PWM_TIM3_ARR_DITHER_4kHz;	// perioda 62500 tiku (dither format: integer<<4)
	}
	TIM2->PSC = 0;							// 250MHz/500000 -> 500 Hz, 250MHz/12500 -> 20 kHz
	TIM3->PSC = 0;							// 250MHz/62500 -> 4 kHz, 250MHz/12500 -> 20 kHz
	TIM2->EGR = TIM_EGR_UG;			// propsani PSC/ARR (preload) pred startem
	TIM3->EGR = TIM_EGR_UG;
	TIM2->SR = 0;
	if (OutputAt20kHz)
		TIM2->CR1 = TIM_CR1_CEN + TIM_CR1_ARPE + TIM_CR1_DITHEN;	// start timer (20 kHz with dithering)
	else
		TIM2->CR1 = TIM_CR1_CEN + TIM_CR1_ARPE;						// start timer (500 Hz native)
	TIM3->CR1 = TIM_CR1_CEN + TIM_CR1_ARPE + TIM_CR1_DITHEN;	// start timer
}

void Light_Control(void)
{
	if (OutputAt20kHz != UnitSettings.Output20kHz) SetupTimerForPwm();

	if (UnitSettings.CtrlMode == CTRL_MODE__7CH_SVC)	// Service Control Red Green Blue Amber PhotoRed RoyalBlue [RGBAPY]
	{
			_process_service__DMX_Source();								// dmx --> HTP --> RGBWI_htp_value
			_process_service__Intensity_Normalize(RGBWI_htp_value[6]);	// RGBWI_htp_value --> DimmerPwm
			Process_TemperaturePowerDown();
			Process_PowerSharingCalc();									// DimmerPwm --> DimmerOut
	}
	else
	if (!CALIBRATION_PROCESS)
	{
			Process_All_Sources();								// dmx --> HTP --> RGBWI_htp_value
			Process_Intensity_Normalize();						// HTP+I --> RGBW_normalized_squared
			Process_Relative_Normalize_Inputs();
			Process_Calculating_Chromacity_for_35deg();			// CCT --> DimmerChr35 & DimmerDif60
			Process_Calculating_Chromacity_for_Temperature(); 	// [DimmerChr35 & DimmerDif60 & Temp] --> DimmerCalib
			Process_ColorBooster();								// calculating --> RGBW_color_booster
			Process_TemperaturePowerDown();
			Process_PowerSharingCalc();							// DimmerPwm --> DimmerOut
			Display_BarGraphs();
	}
	else	// pro toto rizeni [CWGRI] cerpat z programu pro SRL
	{
			PowerDownWats = 0;
			Process_Normalize_For_Calibration();	// CWGR(RDM) --> DimmerPwm
			Process_PowerSharingCalc();				// DimmerPwm --> DimmerOut
			LastCalculationForCCT = -1;
	}
}

void Light_Control_Initialization(void)
{
	start_delay = 50;
	worklight_activated = 0;
	PowerDownWats = 0;
	LastCalculationForCCT = -1;
	TIM2->DIER = TIM_DIER_UIE;
	NVIC->ISER[1] |= (1<<(TIM2_IRQn-32));				// Enable INTERRUPT in NVIC
}

#endif /* COMPILATION_FOR__DLL */


