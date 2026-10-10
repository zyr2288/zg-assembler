import { CompileOption } from "../Base/CompileOption";
import { ExpressionUtils } from "../Base/ExpressionUtils";
import { MyDiagnostic } from "../Base/MyDiagnostic";
import { Localization } from "../I18n/Localization";
import { LineType } from "../Lines/CommonLine";
import { InstructionLine } from "../Lines/InstructionLine";
import { AddInstructionOption, Platform } from "./Platform";

/**
 * SM83-GB汇编
 * 
 * https://gbdev.io/gb-opcodes/optables/
 */
export class AsmSM83_GB {
	static platformName = "SM83-gb";

	constructor() {
		this.Initialize();
	}

	private Initialize() {
		let instruction, opCode, addrType;

		// ===== 单指令操作 =====
		this.AddInstructionSeries1({
			NOP: 0x00, HALT: 0x76, DI: 0xF3, EI: 0xFB,
			RLCA: 0x07, RLA: 0x17, DAA: 0x27, SCF: 0x37,
			RRCA: 0x0F, RRA: 0x1F, CPL: 0x2F, CCF: 0x3F,
			RET: 0xC9, RETI: 0xD9,
		});

		// ===== LD =====
		addrType = ["B", "C", "D", "E", "H", "L", "(HL)", "A"];
		opCode = 0x3F;
		for (let i = 0; i < addrType.length; i++) {
			for (let j = 0; j < addrType.length; j++) {
				opCode++;
				if (addrType[i] === "(HL)" && addrType[j] === "(HL)")
					continue;

				Platform.AddInstruction("LD", { addressingMode: `${addrType[i]}\\s*,\\s*${addrType[j]}`, opCode: [opCode] });
			}
		}

		Platform.AddInstruction("LD", { addressingMode: "($FF00+C)\\s*,\\s*A", opCode: [0xE2] });
		Platform.AddInstruction("LD", { addressingMode: "A\\s*,\\s*($FF00+C)", opCode: [0xF2] });

		Platform.AddInstruction("LD", { addressingMode: "HL\\s*,\\s*SP+[exp]", opCode: [, 0xF8] });
		Platform.AddInstruction("LD", { addressingMode: "SP\\s*,\\s*HL", opCode: [0xf9] });

		this.AddInstructionSeries2("LD", ["(BC)\\s*,\\s*A", "(DE)\\s*,\\s*A", "(HL+)\\s*,\\s*A", "(HL-)\\s*,\\s*A"], 0x02, 0, 0x10);
		this.AddInstructionSeries2("LD", ["A\\s*,\\s*(BC)", "A\\s*,\\s*(DE)", "A\\s*,\\s*(HL+)", "A\\s*,\\s*(HL-)"], 0x0A, 0, 0x10);

		Platform.AddInstruction("LD", { addressingMode: "([exp])\\s*,\\s*SP", opCode: [, , 0x08] });
		this.AddInstructionSeries2("LD", ["BC\\s*,\\s*[exp]", "DE\\s*,\\s*[exp]", "HL\\s*,\\s*[exp]", "SP\\s*,\\s*[exp]"], 0x01, 2, 0x10);
		this.AddInstructionSeries2("LD", ["B\\s*,\\s*[exp]", "D\\s*,\\s*[exp]", "H\\s*,\\s*[exp]", "(HL)\\s*,\\s*[exp]"], 0x06, 1, 0x10);
		this.AddInstructionSeries2("LD", ["([exp])\\s*,\\s*A", "A\\s*,\\s*([exp])"], 0xEA, 2, 0x10);
		this.AddInstructionSeries2("LD", ["C\\s*,\\s*[exp]", "E\\s*,\\s*[exp]", "L\\s*,\\s*[exp]", "A\\s*,\\s*[exp]"], 0x0E, 1, 0x10);

		// ===== LDH =====
		this.AddInstructionSeries2("LDH", ["(C)\\s*,\\s*A", "A\\s*,\\s*(C)"], 0xE2, 1, 0x10);
		this.AddInstructionSeries2("LDH", ["([exp])\\s*,\\s*A", "A\\s*,\\s*([exp])"], 0xE0, 0, 0x10, this.SpecialLDH.bind(this));

		// ===== INC =====
		this.AddInstructionSeries2("INC", ["BC", "DE", "HL", "SP"], 0x03, 0, 0x10);
		this.AddInstructionSeries2("INC", ["B", "D", "H", "(HL)"], 0x04, 0, 0x10);
		this.AddInstructionSeries2("INC", ["C", "E", "L", "A"], 0x0C, 0, 0x10);

		// ==== DEC =====
		this.AddInstructionSeries2("DEC", ["B", "D", "H", "(HL)"], 0x05, 0, 0x10);
		this.AddInstructionSeries2("DEC", ["BC", "DE", "HL", "SP"], 0x0B, 0, 0x10);
		this.AddInstructionSeries2("DEC", ["C", "E", "L", "A"], 0x0D, 0, 0x10);

		// ===== JR =====
		this.AddInstructionSeries2("JR", ["NZ\\s*,\\s*[exp]", "NC\\s*,\\s*[exp]"], 0x20, 0, 0x10, this.SpecialJR.bind(this));
		this.AddInstructionSeries2("JR", ["C\\s*,\\s*[exp]", "Z\\s*,\\s*[exp]", "[exp]"], 0x38, 0, -0x10, this.SpecialJR.bind(this));

		// 这个必须放这里，否则解析有误
		this.AddInstructionSeries2("ADD", ["HL\\s*,\\s*BC", "HL\\s*,\\s*DE", "HL\\s*,\\s*HL", "HL\\s*,\\s*SP"], 0x09, 0, 0x10);

		instruction = ["ADD", "ADC", "SUB", "SBC", "AND", "XOR", "OR", "CP"];
		addrType = ["B", "C", "D", "E", "H", "L", "(HL)", "A"];
		opCode = 0x80;
		for (let i = 0; i < instruction.length; i++) {
			for (let j = 0; j < addrType.length; j++) {
				Platform.AddInstruction(instruction[i], { addressingMode: `A\\s*,\\s*${addrType[j]}`, opCode: [opCode] });
				Platform.AddInstruction(instruction[i], { addressingMode: `${addrType[j]}`, opCode: [opCode] });
				opCode++;
			}
		}

		// ===== ADD =====
		Platform.AddInstruction("ADD", { addressingMode: "SP\\s*,\\s*[exp]", opCode: [, 0xE8] });

		// ===== 散装运算符 =====
		Platform.AddInstruction("ADD", { addressingMode: "A\\s*,\\s*[exp]", opCode: [, 0xC6] });
		Platform.AddInstruction("ADD", { addressingMode: "[exp]", opCode: [, 0xC6] });

		Platform.AddInstruction("ADC", { addressingMode: "A\\s*,\\s*[exp]", opCode: [, 0xCE] });
		Platform.AddInstruction("ADC", { addressingMode: "[exp]", opCode: [, 0xCE] });

		Platform.AddInstruction("SUB", { addressingMode: "A\\s*,\\s*[exp]", opCode: [, 0xD6] });
		Platform.AddInstruction("SUB", { addressingMode: "[exp]", opCode: [, 0xD6] });

		Platform.AddInstruction("SBC", { addressingMode: "A\\s*,\\s*[exp]", opCode: [, 0xDE] });
		Platform.AddInstruction("SBC", { addressingMode: "[exp]", opCode: [, 0xDE] });

		Platform.AddInstruction("AND", { addressingMode: "A\\s*,\\s*[exp]", opCode: [, 0xE6] });
		Platform.AddInstruction("AND", { addressingMode: "[exp]", opCode: [, 0xE6] });

		Platform.AddInstruction("XOR", { addressingMode: "A\\s*,\\s*[exp]", opCode: [, 0xEE] });
		Platform.AddInstruction("XOR", { addressingMode: "[exp]", opCode: [, 0xEE] });

		Platform.AddInstruction("OR", { addressingMode: "A\\s*,\\s*[exp]", opCode: [, 0xF6] });
		Platform.AddInstruction("OR", { addressingMode: "[exp]", opCode: [, 0xF6] });

		Platform.AddInstruction("CP", { addressingMode: "A\\s*,\\s*[exp]", opCode: [, 0xFE] });
		Platform.AddInstruction("CP", { addressingMode: "[exp]", opCode: [, 0xFE] });

		Platform.AddInstruction("STOP", { addressingMode: "[exp]", opCode: [, 0x10] });

		// ===== RET =====
		this.AddInstructionSeries2("RET", ["NZ", "NC"], 0xC0, 0, 0x10);
		this.AddInstructionSeries2("RET", ["Z", "C"], 0xC8, 0, 0x10);

		// ===== JP =====
		Platform.AddInstruction("JP", { addressingMode: "HL", opCode: [0xE9] });
		this.AddInstructionSeries2("JP", ["NZ\\s*,\\s*[exp]", "NC\\s*,\\s*[exp]"], 0xC2, 2, 0x10);
		this.AddInstructionSeries2("JP", ["Z\\s*,\\s*[exp]", "C\\s*,\\s*[exp]"], 0xCA, 2, 0x10);
		Platform.AddInstruction("JP", { addressingMode: "[exp]", opCode: [, , 0xC3] });

		// ===== CALL =====
		this.AddInstructionSeries2("CALL", ["NZ\\s*,\\s*[exp]", "NC\\s*,\\s*[exp]"], 0xC4, 2, 0x10);
		this.AddInstructionSeries2("CALL", ["Z\\s*,\\s*[exp]", "C\\s*,\\s*[exp]"], 0xCC, 2, 0x10);
		Platform.AddInstruction("CALL", { addressingMode: "[exp]", opCode: [, , 0xCD] });

		// ===== PUSH POP =====
		this.AddInstructionSeries2("POP", ["BC", "DE", "HL", "AF"], 0xC1, 0, 0x10);
		this.AddInstructionSeries2("PUSH", ["BC", "DE", "HL", "AF"], 0xC5, 0, 0x10);

		// ===== RST =====
		this.AddInstructionSeries2("RST", ["0x00", "0x10", "0x20", "0x30"], 0xC7, 0, 0x10);
		this.AddInstructionSeries2("RST", ["00H", "10H", "20H", "30H"], 0xC7, 0, 0x10);
		this.AddInstructionSeries2("RST", ["0x08", "0x18", "0x28", "0x38"], 0xCF, 0, 0x10);
		this.AddInstructionSeries2("RST", ["08H", "18H", "28H", "38H"], 0xCF, 0, 0x10);

		// ===== CB op =====
		instruction = ["RLC", "RRC", "RL", "RR", "SLA", "SRA", "SWAP", "SRL"];
		addrType = ["B", "C", "D", "E", "H", "L", "(HL)", "A"];
		opCode = 0x00;
		for (let i = 0; i < instruction.length; i++) {
			for (let j = 0; j < addrType.length; j++) {
				Platform.AddInstruction(instruction[i], { addressingMode: addrType[j], opCode: [0xCB + (opCode << 8)], opCodeLength: [2] });
				opCode++;
			}
		}
		opCode = 0x40;
		instruction = ["BIT", "RES", "SET"];
		for (let i = 0; i < instruction.length; i++) {
			for (let j = 0; j < 8; j++) {
				for (let k = 0; k < addrType.length; k++) {
					Platform.AddInstruction(instruction[i], { addressingMode: `${j}\\s*,\\s*${addrType[k]}`, opCode: [0xCB + (opCode << 8)], opCodeLength: [2] });
					opCode++;
				}
			}
		}
	}
	private AddInstructionSeries1(insAndOpCode: Record<string, number>) {
		for (const key in insAndOpCode)
			Platform.AddInstruction(key, { opCode: [insAndOpCode[key]] });
	}

	/**
	 * 
	 * @param instruction 操作指令
	 * @param addrTypes 寻址方式
	 * @param startOpCode 开始指令码
	 * @param opCodeLength 指令码长度
	 * @param step 步长
	 * @param spProcess 
	 */
	private AddInstructionSeries2(instruction: string, addrTypes: string[], startOpCode: number, opCodeLength: number, step: number, spProcess?: AddInstructionOption["spProcess"]) {
		let opCode: number[];
		for (let i = 0; i < addrTypes.length; i++) {
			opCode = [];
			opCode[opCodeLength] = startOpCode;
			Platform.AddInstruction(instruction, { addressingMode: addrTypes[i], opCode, spProcess });
			startOpCode += step;
		}
	}

	private SpecialJR(option: CompileOption) {
		const line = option.GetCurrent<InstructionLine>();
		const tempValue = ExpressionUtils.GetValue(line.expressions[0].parts, option);
		if (!tempValue.success) {
			line.lineResult.result.length = 2;
			return;
		}

		const temp = tempValue.value - line.lineResult.address.org - 2;
		if (temp > 127 || temp < -128) {
			line.lineType = LineType.Error;
			const errorMsg = Localization.GetMessage("Argument out of range");
			MyDiagnostic.PushException(line.instruction, errorMsg);
			return;
		}

		line.lineResult.SetResult(line.addressMode.opCode[0]!, 0, 1);
		line.lineResult.SetResult(temp & 0xFF, 1, 1);
		line.lineType = LineType.Finished;
	}

	private SpecialLDH(option: CompileOption) {
		const line = option.GetCurrent<InstructionLine>();
		const tempValue = ExpressionUtils.GetValue(line.expressions[0].parts, option);
		if (!tempValue.success) {
			line.lineResult.result.length = 2;
			return;
		}

		line.lineResult.SetResult(line.addressMode.opCode[0]!, 0, 1);
		line.lineResult.SetResult(tempValue.value & 0xFF, 1, 1);
		line.lineType = LineType.Finished;
	}
}