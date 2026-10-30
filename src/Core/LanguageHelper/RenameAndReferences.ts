import { Expression, PriorityType } from "../Base/ExpressionUtils";
import { ILabelNormal, LabelScope, LabelUtils } from "../Base/Label";
import { Macro, MacroUtils } from "../Base/Macro";
import { Token } from "../Base/Token";
import { CommandTagBase } from "../Command/Command";
import { DataCommandTag } from "../Command/DataCommand";
import { DefTag } from "../Command/DefinedCommand";
import { EnumTag } from "../Command/EnumCommand";
import { Compiler } from "../Compiler/Compiler";
import { Localization } from "../I18n/Localization";
import { CommandLine } from "../Lines/CommandLine";
import { CommonLine, LineType } from "../Lines/CommonLine";
import { HelperUtils, MatchResult } from "./HelperUtils";

export class RenameAndReferences {

	private static SaveRename = {
		token: undefined as Token | undefined,
		type: "none" as MatchResult["type"],
		macro: undefined as Macro | undefined,
		fileIndex: 0,
		/**是否搜索特定的文件，-1为不是特定文件 */
		targetFile: -1
	};

	/***** 重命名 *****/

	//#region 预备命名，获取重命名的范围
	/**
	 * 预备命名，获取重命名的范围
	 * @param filePath 文件路径
	 * @param lineNumber 行号，从0开始
	 * @param lineText 该行文本内容
	 * @param currect 当前光标位置
	 * @returns 文本起始位置和长度
	 */
	static PreRename(filePath: string, lineText: string, lineNumber: number, currect: number) {

		Compiler.ChangeEnviroment("edit");
		RenameAndReferences.ClearRename();

		const fileIndex = Compiler.enviroment.GetFileIndex(filePath, false);
		RenameAndReferences.SaveRename.fileIndex = fileIndex;
		const temp = HelperUtils.FindMatchToken(fileIndex, lineText, lineNumber, currect);

		if (temp.type === "number")
			return Localization.GetMessage("rename error");

		if (temp.type === "none" && LabelUtils.CheckIllegal(lineText.trim(), true)) {
			temp.type = "label";
			temp.token = new Token(lineText, { line: lineNumber }).Trim();
			if (!RenameAndReferences.CheckLabelIllegal(temp.token.text, true))
				return Localization.GetMessage("rename error");
		}

		const result = { start: 0, length: 0 };
		switch (temp.type) {
			case "filePath":
				return Localization.GetMessage("rename error");
			case "label":
			case "macroLabel":
				if (!RenameAndReferences.CheckLabelIllegal(temp.token!.text, true))
					return Localization.GetMessage("rename error");

				result.start = temp.token!.start;
				result.length = temp.token!.length;
				RenameAndReferences.SaveRename.token = temp.token;
				RenameAndReferences.SaveRename.type = temp.type;
				RenameAndReferences.SaveRename.macro = temp.tag;
				// if (temp.macro) {
				// 	const label = temp.macro.labels.get(RenameProvider.SaveRename.token!.text) ?? temp.macro.params.get(RenameProvider.SaveRename.token!.text);
				// 	if (label) {
				// 		RenameProvider.SaveRename.macro = temp.macro;
				// 		RenameProvider.SaveRename.type = "MacroLabel";
				// 	}
				// }
				break;
			case "macro":
				result.start = temp.token!.start;
				result.length = temp.token!.length;
				RenameAndReferences.SaveRename.token = temp.token;
				RenameAndReferences.SaveRename.type = "macro";
				RenameAndReferences.SaveRename.macro = temp.tag;
				break;
			// case "DataGroup":
			// 	return Localization.GetMessage("rename error");
			case "macroParams":
				RenameAndReferences.SaveRename.token = temp.token;
				RenameAndReferences.SaveRename.type = "macroParams";
				RenameAndReferences.SaveRename.macro = temp.tag;
				break;
		}

		return result;
	}
	//#endregion 预备命名，获取重命名的范围

	//#region 重命名标签
	/**
	 * 重命名标签
	 * @param newLabelStr 新名字
	 * @returns 文件ID与Token[]，空为命名错误
	 */
	static RenameLabel(newLabelStr: string) {
		if (RenameAndReferences.SaveRename.type === "none")
			return Localization.GetMessage("rename error");

		if (!RenameAndReferences.CheckLabelIllegal(newLabelStr, RenameAndReferences.SaveRename.type !== "macro"))
			return Localization.GetMessage("rename error");

		const newLabelToken = new Token(newLabelStr);
		const orgLabel = LabelUtils.FindLabel(newLabelToken, { fileIndex: RenameAndReferences.SaveRename.fileIndex });
		if (orgLabel) {
			return Localization.GetMessage("Label {0} is already defined", newLabelStr);
		}

		const result = new Map<string, Token[]>();

		let temp;

		// 原始位置重命名
		switch (RenameAndReferences.SaveRename.type) {
			case "label":
				temp = LabelUtils.FindLabel(
					RenameAndReferences.SaveRename.token!,
					{ fileIndex: RenameAndReferences.SaveRename.fileIndex, macro: RenameAndReferences.SaveRename.macro }
				);
				if (temp) {
					if (temp.scope === LabelScope.Local)
						RenameAndReferences.SaveRename.targetFile = RenameAndReferences.SaveRename.fileIndex;

					const fileName = Compiler.enviroment.GetFilePath(temp.fileIndex);
					const tokens = result.get(fileName) ?? [];
					tokens.push(temp.token);
					result.set(fileName, tokens);
					LabelUtils.RenameLabel(temp as ILabelNormal, newLabelStr);
				}
				break;
			case "macroLabel":
				temp = LabelUtils.FindLabel(
					RenameAndReferences.SaveRename.token!,
					{ fileIndex: RenameAndReferences.SaveRename.fileIndex, macro: RenameAndReferences.SaveRename.macro }
				);
				if (temp) {
					const fileName = Compiler.enviroment.GetFilePath(temp.fileIndex);
					const tokens = result.get(fileName) ?? [];
					tokens.push(temp.token);
					result.set(fileName, tokens);
				}
				break;
			case "macroParams":
				const macroLabel = LabelUtils.FindLabel(
					RenameAndReferences.SaveRename.token!,
					{ macro: RenameAndReferences.SaveRename.macro }
				);
				if (macroLabel) {
					const fileName = Compiler.enviroment.GetFilePath(macroLabel.fileIndex);
					const tokens = result.get(fileName) ?? [];
					tokens.push(macroLabel.token);
					RenameAndReferences.SaveLineToken(
						RenameAndReferences.SaveRename.type,
						RenameAndReferences.SaveRename.token!.text,
						RenameAndReferences.SaveRename.macro!.lines,
						tokens
					);
					result.set(fileName, tokens);
					return result;
				}
				break;
			case "macro":
				const macro = Compiler.enviroment.allMacro.get(RenameAndReferences.SaveRename.token!.text);
				if (macro) {
					const fileName = Compiler.enviroment.GetFilePath(macro.fileIndex);
					const tokens = result.get(fileName) ?? [];
					tokens.push(macro.name);
					result.set(fileName, tokens);
					MacroUtils.Rename(macro, newLabelStr);
				}
				break;
		}

		// 所有引用重命名
		const allLineKeys = Compiler.enviroment.allLine.keys();
		for (const key of allLineKeys) {
			if (RenameAndReferences.SaveRename.targetFile >= 0 &&
				key !== RenameAndReferences.SaveRename.targetFile)
				continue;

			const lines = Compiler.enviroment.allLine.get(key)!;
			const fileName = Compiler.enviroment.GetFilePath(key);
			const tokens = result.get(fileName) ?? [];
			RenameAndReferences.SaveLineToken(RenameAndReferences.SaveRename.type, RenameAndReferences.SaveRename.token!.text, lines, tokens);
			result.set(fileName, tokens);
		}
		return result;
	}
	//#endregion 重命名标签

	//#region 清除重命名参数
	private static ClearRename() {
		RenameAndReferences.SaveRename.fileIndex = -1;
		RenameAndReferences.SaveRename.targetFile = -1;
		RenameAndReferences.SaveRename.type = "none";
		RenameAndReferences.SaveRename.token = undefined;
		RenameAndReferences.SaveRename.macro = undefined;
	}
	//#endregion 清除重命名参数

	//#region 检查标签是否合规
	/**
	 * 检查标签是否合规
	 * @param text 检查的文本
	 * @param allowDot 是否允许点
	 * @returns true为合规
	 */
	private static CheckLabelIllegal(text: string, allowDot: boolean) {

		// 是否合规
		if (!LabelUtils.CheckIllegal(text, allowDot))
			return false;

		// 所有小节是否为空
		const allPart = text.split(".");
		for (let i = 1; i < allPart.length; i++) {
			if (!allPart[i])
				return false;
		}

		return true;
	}
	//#endregion 检查标签是否合规

	/***** 查找引用和定义 *****/

	//#region 查找引用和定义
	/**
	 * 查找引用和定义
	 * @param filePath 文件路径
	 * @param lineText 行文本
	 * @param lineNumber 行号
	 * @param currect 当前光标位置
	 * @returns 
	 */
	static GetReferences(filePath: string, lineText: string, lineNumber: number, currect: number) {
		Compiler.ChangeEnviroment("edit");

		RenameAndReferences.ClearRename();
		const fileIndex = Compiler.enviroment.GetFileIndex(filePath, false);
		const temp = HelperUtils.FindMatchToken(fileIndex, lineText, lineNumber, currect);

		const result: Map<string, Token[]> = new Map();
		switch (temp.type) {
			case "number":
			case "comment":
			case "instruction":
			case "command":
			case "none":
			case "filePath":
				return result;
			case "label":
				if (temp.token?.text.startsWith("."))
					RenameAndReferences.SaveRename.targetFile = fileIndex;

				break;
			case "macro":
				break;
			case "macroParams":
				const tag = temp.tag as Macro;
				const fileName = Compiler.enviroment.GetFilePath(fileIndex);
				const tokens = result.get(fileName) ?? [];
				temp.type = "label";
				RenameAndReferences.SaveLineToken(temp.type, temp.token!.text, tag.lines, tokens);
				result.set(fileName, tokens);
				return result;
		}

		// 所有引用重命名
		const allLineKeys = Compiler.enviroment.allLine.keys();
		for (const key of allLineKeys) {
			if (RenameAndReferences.SaveRename.targetFile >= 0 &&
				key !== RenameAndReferences.SaveRename.targetFile)
				continue;

			const lines = Compiler.enviroment.allLine.get(key)!;
			const fileName = Compiler.enviroment.GetFilePath(key);
			const tokens = result.get(fileName) ?? [];
			RenameAndReferences.SaveLineToken(temp.type, temp.token!.text, lines, tokens);
			result.set(fileName, tokens);
		}
		return result;
	}
	//#endregion 查找引用和定义

	/***** 其它 *****/

	//#region 查找所有匹配的词元
	/**
	 * 查找所有匹配的词元
	 * @param lines 要检查的所有行
	 * @param resultToken 要保存的结果Token
	 */
	private static SaveLineToken(matchType: MatchResult["type"], matchText: string, lines: CommonLine[], resultToken: Token[], macro?: Macro) {
		for (let i = 0; i < lines.length; i++) {
			const line = lines[i];
			if (!line || line.lineType == LineType.Ignore)
				continue;

			switch (line.key) {
				case "macro":
					if (matchType === "macro" && line.name.text === matchText)
						resultToken.push(line.name);

					break;
				case "instruction":
					RenameAndReferences.FindMatchInExpression({ matchType, matchText, resultToken, expressions: line.expressions, macro });
					break;
				case "variable":
					RenameAndReferences.FindMatchInExpression({ matchType, matchText, resultToken, expressions: [line.expression], macro });
					break;
				case "command":
					RenameAndReferences.GetCommandExpression(matchType, matchText, line, resultToken, macro);
					break;
			}
		}
	}
	//#endregion 查找所有匹配的词元

	//#region 获取命令表达式
	private static GetCommandExpression(matchType: MatchResult["type"], matchText: string, line: CommandLine, resultToken: Token[], macro?: Macro) {
		const com = line.command.text.toUpperCase();

		let tag;
		switch (com) {
			case ".DB": case ".DW": case ".DL":
				tag = line.tag as DataCommandTag;
				RenameAndReferences.FindMatchInExpression({ matchType, matchText, resultToken, expressions: tag, macro });
				break;
			case ".DEF":
				tag = line.tag as DefTag;
				if (tag.exp)
					RenameAndReferences.FindMatchInExpression({ matchType, matchText, resultToken, expressions: [tag.exp], macro });
				break;
			case ".ORG": case ".BASE":
			case ".IF": case ".ELSEIF":
				tag = line.tag as CommandTagBase;
				if (tag.exp)
					RenameAndReferences.FindMatchInExpression({ matchType, matchText, resultToken, expressions: [tag.exp], macro });
				break;
			case ".ENUM":
				tag = line.tag as EnumTag;
				if (tag.exp)
					RenameAndReferences.FindMatchInExpression({ matchType, matchText, resultToken, expressions: [tag.exp], macro });

				for (let i = 0; i < tag.lines.length; i++) {
					const line = tag.lines[i];
					if (!line)
						continue;

					RenameAndReferences.FindMatchInExpression({ matchType, matchText, resultToken, expressions: [line.expression] });
				}
				break;
			case ".MACRO":
				tag = line.tag as Macro;
				if (!tag)
					break;

				RenameAndReferences.SaveLineToken(RenameAndReferences.SaveRename.type, matchText, tag.lines, resultToken, tag);
				break;
		}
	}
	//#endregion 获取命令表达式

	//#region 重命名表达式
	/**
	 * 重命名表达式
	 * @param rename 原来的名称
	 * @param result 重命名结果Token集合
	 * @param expressions 所有表达式
	 */
	private static FindMatchInExpression(option: { matchType: MatchResult["type"], matchText: string, resultToken: Token[], expressions: Expression[], macro?: Macro }) {
		for (let i = 0; i < option.expressions.length; i++) {
			for (let j = 0; j < option.expressions[i].parts.length; j++) {
				const part = option.expressions[i].parts[j];
				if ((option.matchType === "label" && option.macro?.labels.has(option.matchText)) ||
					(option.matchType === "macroParams" && !option.macro?.params.has(option.matchText)) ||
					(part.type !== PriorityType.Level_0_Sure && part.type !== PriorityType.Level_1_Label) ||
					part.token.text !== option.matchText)
					continue;

				option.resultToken.push(part.token);
			}
		}
	}
	//#endregion 重命名表达式

}